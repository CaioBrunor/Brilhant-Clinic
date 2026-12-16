import bcrypt from "bcrypt";
import { env } from "../../config/env.js";
import { getDummyHash } from "../../utils/dummyHash.js";
import {
  generateSessionToken,
  hashSessionToken,
  hashStaffCodeFailuresIdentifier,
  hashStaffLoginIdentifier,
  hashStaffReauthIdentifier,
  hashStaffRecoveryCode,
  isWellFormedSessionToken,
} from "../../utils/crypto.js";
import { AppError } from "../../utils/errors.js";
import {
  base32Encode,
  buildOtpauthUri,
  generateTotpSecret,
  verifyTotp,
} from "../../utils/totp.js";
import { validationError } from "../../utils/validate.js";
import { PASSWORD_MAX_BYTES, isBlocked } from "../auth/auth.policy.js";
import { isWellFormedEmail } from "../auth/auth.validator.js";
import { recordAudit } from "../audit/audit.service.js";
import { photoVersionFrom, toStaff } from "./staff.dto.js";
import {
  MAX_STAFF_SESSIONS,
  MESSAGES,
  STAFF_CODE_FAILURES_LIMIT,
  STAFF_LOGIN_LIMIT,
  STAFF_REAUTH_LIMIT,
  STAFF_SESSION_IDLE_MS,
  STAFF_SESSION_MAX_AGE_MS,
  STAFF_SESSION_TOUCH_INTERVAL_MS,
  TOTP_ISSUER,
} from "./staff.policy.js";
import {
  formatRecoveryCode,
  generateRecoveryCodes,
  normalizeRecoveryCode,
} from "./staff.recoveryCodes.js";
import { effectivePermissions } from "./staff.permissions.js";
import * as repository from "./staff.repository.js";
import { openTotpSecret, sealTotpSecret } from "./staff.secrets.js";
import { isStaffPasswordTooSimilar } from "./staff.validator.js";

// Segredo TOTP ficticio: o login de uma conta que nao existe (ou nao pode entrar) gasta o mesmo
// tempo de TOTP que o de uma conta real (o de bcrypt vem de getDummyHash).
const DUMMY_TOTP_SECRET = generateTotpSecret();
// UUID v4 nunca e todo zero: serve de "pessoa" nas consultas do codigo de recuperacao.
const NO_ACCOUNT_ID = "00000000-0000-0000-0000-000000000000";

const invalidCredentials = () =>
  new AppError(401, "INVALID_CREDENTIALS", MESSAGES.invalidCredentials);
const reauthFailed = () => new AppError(401, "REAUTH_FAILED", MESSAGES.reauthFailed);
const invalidSetupToken = () => new AppError(400, "INVALID_SETUP_TOKEN", MESSAGES.invalidSetupToken);
const invalidTotpCode = () => new AppError(400, "INVALID_TOTP_CODE", MESSAGES.invalidTotpCode);

function tooManyAttempts(lockedUntil, now) {
  // Invariante: quem esta bloqueado tem prazo (mesmo criterio do login do site).
  if (!lockedUntil) {
    throw new Error("Estado de bloqueio inconsistente: tentativas acima do limite sem prazo.");
  }
  const seconds = Math.max(1, Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000));
  return new AppError(429, "TOO_MANY_ATTEMPTS", MESSAGES.tooManyAttempts, {
    headers: { "Retry-After": String(seconds) },
  });
}

function exceedsPasswordLimits(password) {
  return Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES || password.includes("\u0000");
}

const TOTP_CODE_PATTERN = /^\d{6}$/;

// `now` e o relogio (injetado, para testar as expiracoes); `background` roda o que fica para
// depois da resposta (utils/background.js).
export function createStaffService({ now, background }) {
  // ---- Segundo fator no login ----

  // Confere o segundo fator. TOTP: sempre calcula (segredo ficticio se a conta nao serve).
  // Codigo de recuperacao: a mesma consulta, com uma "pessoa" inexistente se a conta nao serve.
  async function checkSecondFactor(staff, usable, rawCode, at) {
    const code = typeof rawCode === "string" ? rawCode.trim() : "";

    if (TOTP_CODE_PATTERN.test(code)) {
      const secret = usable ? openTotpSecret(staff.id, staff.totpSecretEnc) : DUMMY_TOTP_SECRET;
      const result = verifyTotp(secret, code, {
        now: at,
        lastStep: usable ? staff.totpLastStep : null,
      });
      return { kind: "totp", ok: usable && result.valid, step: result.step };
    }

    const normalized = normalizeRecoveryCode(code);
    if (normalized) {
      const staffId = staff?.id ?? NO_ACCOUNT_ID;
      const codeHash = hashStaffRecoveryCode(staffId, normalized);
      const exists = await repository.findUnusedRecoveryCode(staffId, codeHash);
      return { kind: "recovery", ok: usable && exists, codeHash };
    }

    return { kind: "invalid", ok: false };
  }

  // Recusa de entrada. O que depende de a conta existir (somar a recusa, contar o erro do
  // segundo fator, gravar a auditoria) roda DEPOIS da resposta: o tempo dela nao revela se a
  // conta existe nem se a senha estava certa.
  function bookkeepRefusal({ staff, attempt, secondFactorFailed, ip, at }) {
    if (!staff) return;
    background.run("staff_login_refusal_failed", async () => {
      await repository.incrementRefusedLogins(staff.id);

      // O bloqueio por e-mail comeca na tentativa que atinge o limite.
      if (attempt.failures === STAFF_LOGIN_LIMIT.maxFailures) {
        await recordAudit(repository.defaultDb, {
          action: "staff.lockout",
          entityId: staff.id,
          details: { reason: "EMAIL" },
          ip,
          now: at,
        });
      }

      if (secondFactorFailed) {
        const counter = await repository.registerAttempt(
          hashStaffCodeFailuresIdentifier(staff.id),
          at,
          STAFF_CODE_FAILURES_LIMIT,
          "STAFF_CODE_FAILURES",
        );
        if (counter.failures === STAFF_CODE_FAILURES_LIMIT.maxFailures) {
          await recordAudit(repository.defaultDb, {
            action: "staff.lockout",
            entityId: staff.id,
            details: { reason: "CODE_FAILURES" },
            ip,
            now: at,
          });
        }
      }
    });
  }

  // ---- Login ----

  async function login({ email, password, code, ip, previousToken }) {
    const at = now();
    const emailId = hashStaffLoginIdentifier(email);

    // Conta a tentativa (exista a conta ou nao) antes de conferir a senha.
    const attempt = await repository.registerAttempt(emailId, at, STAFF_LOGIN_LIMIT, "STAFF_LOGIN");
    if (isBlocked(attempt, STAFF_LOGIN_LIMIT)) throw tooManyAttempts(attempt.lockedUntil, at);

    // E-mail fora do formato do cadastro nunca consulta o banco; igualdade exata, nao a da
    // colacao (mesma defesa do login do site).
    const found = isWellFormedEmail(email) ? await repository.findStaffByEmail(email) : null;
    const staff = found?.email === email ? found : null;

    // Bloqueio da conta por erros do segundo fator: consultado ANTES de conferir a senha.
    if (staff) {
      const lock = await repository.findAttempt(hashStaffCodeFailuresIdentifier(staff.id));
      if (lock?.lockedUntil && lock.lockedUntil > at) throw tooManyAttempts(lock.lockedUntil, at);
    }

    const usable = Boolean(
      staff?.passwordHash && staff.totpSecretEnc && staff.totpEnabledAt && !staff.disabledAt,
    );
    // Senha fora dos limites do bcrypt nunca foi aceita: e incorreta (o compare roda do mesmo jeito).
    const candidate = exceedsPasswordLimits(password) ? "" : password;
    const passwordMatches = await bcrypt.compare(
      candidate,
      usable ? staff.passwordHash : await getDummyHash(),
    );
    const factor = await checkSecondFactor(staff, usable, code, at);

    const refuse = (secondFactorFailed) => {
      bookkeepRefusal({ staff, attempt, secondFactorFailed, ip, at });
      return invalidCredentials();
    };

    if (!usable || !passwordMatches || candidate !== password) throw refuse(false);
    if (!factor.ok) throw refuse(true);

    const token = generateSessionToken();
    const outcome = await repository.runStaffTransaction(staff.id, async (tx) => {
      const fresh = await repository.readLoginState(tx, staff.id);
      if (!fresh || fresh.disabledAt || !fresh.totpEnabledAt) return null;

      // Consome o fator: passo TOTP maior que o ultimo ou codigo de recuperacao ainda nao usado.
      const claimed =
        factor.kind === "totp"
          ? await repository.claimTotpStep(tx, staff.id, factor.step)
          : await repository.claimRecoveryCode(tx, staff.id, factor.codeHash, at);
      if (!claimed) return null;

      await repository.createStaffSession(tx, {
        staffId: staff.id,
        tokenHash: hashSessionToken(token),
        now: at,
        idleCutoff: new Date(at.getTime() - STAFF_SESSION_IDLE_MS),
        expiresAt: new Date(at.getTime() + STAFF_SESSION_MAX_AGE_MS),
        replacedTokenHash: isWellFormedSessionToken(previousToken)
          ? hashSessionToken(previousToken)
          : undefined,
        maxSessions: MAX_STAFF_SESSIONS,
      });
      await repository.recordLoginSuccess(tx, staff.id, at);

      const usedRecoveryCode = factor.kind === "recovery";
      await recordAudit(tx, {
        action: "staff.login",
        actorStaffId: staff.id,
        entityId: staff.id,
        details: { recoveryCode: usedRecoveryCode },
        ip,
        now: at,
      });
      // Uma linha agregada com as recusas desde a entrada anterior (so o numero; o IP de quem
      // errou nao e guardado, e o desta requisicao e o da pessoa que acabou de entrar).
      if (fresh.failedLoginsSinceLastLogin > 0) {
        await recordAudit(tx, {
          action: "staff.login_refused",
          entityId: staff.id,
          details: { count: fresh.failedLoginsSinceLastLogin },
          now: at,
        });
      }
      let recoveryCodesRemaining;
      if (usedRecoveryCode) {
        recoveryCodesRemaining = await repository.countUnusedRecoveryCodes(tx, staff.id);
        await recordAudit(tx, {
          action: "staff.recovery_code_used",
          actorStaffId: staff.id,
          entityId: staff.id,
          details: { remaining: recoveryCodesRemaining },
          now: at,
        });
      }

      return {
        previousLoginAt: fresh.lastLoginAt,
        failedLoginsSinceLastLogin: fresh.failedLoginsSinceLastLogin,
        usedRecoveryCode,
        recoveryCodesRemaining,
      };
    });

    // Codigo repetido (outro pedido consumiu o passo antes) ou conta desativada no meio: falha comum.
    if (!outcome) throw refuse(true);

    await repository.resetLoginAttempts(emailId);

    return {
      token,
      staff: toStaff({ ...staff, lastLoginAt: at, failedLoginsSinceLastLogin: 0 }),
      previousLoginAt: outcome.previousLoginAt,
      failedLoginsSinceLastLogin: outcome.failedLoginsSinceLastLogin,
      usedRecoveryCode: outcome.usedRecoveryCode,
      ...(outcome.usedRecoveryCode
        ? { recoveryCodesRemaining: outcome.recoveryCodesRemaining }
        : {}),
    };
  }

  async function logout(token) {
    if (!isWellFormedSessionToken(token)) return;
    await repository.deleteStaffSessionByTokenHash(hashSessionToken(token));
  }

  // ---- Sessao ----

  // Devolve { staff, tokenHash } ou null. A pessoa e relida do banco a CADA requisicao: conta
  // desativada ou sem primeiro acesso concluido perde o acesso na hora, mesmo com sessao valida.
  // Perfil e estado nunca vem da sessao. `touch: false` (contador de pendencias) nao renova.
  async function authenticate(token, { touch = true } = {}) {
    if (!isWellFormedSessionToken(token)) return null;

    const tokenHash = hashSessionToken(token);
    const session = await repository.findStaffSession(tokenHash);
    if (!session) return null;

    const at = now();
    const idleFor = at.getTime() - session.lastSeenAt.getTime();
    if (session.expiresAt <= at || idleFor >= STAFF_SESSION_IDLE_MS) {
      await repository.deleteStaffSessionById(session.id);
      return null;
    }

    const person = session.staffUser;
    if (person.disabledAt || !person.passwordHash || !person.totpEnabledAt) {
      await repository.deleteStaffSessionById(session.id);
      return null;
    }

    if (touch && idleFor >= STAFF_SESSION_TOUCH_INTERVAL_MS) {
      await repository.touchStaffSession(session.id, at);
    }
    // Permissoes efetivas (secao 17.2): perfil + liberacoes lidas AGORA do banco, nunca da sessao
    // nem do cliente. A proprietaria ignora a tabela.
    const permissions = new Set(
      effectivePermissions({
        role: person.role,
        grants: person.permissionGrants.map((grant) => grant.permission),
      }),
    );
    return {
      staff: { id: person.id, name: person.name, email: person.email, role: person.role, permissions },
      tokenHash,
    };
  }

  async function getProfile(staffId) {
    const row = await repository.findStaffById(staffId);
    const lock = await repository.findAttempt(hashStaffCodeFailuresIdentifier(staffId));
    return toStaff(row, {
      codeLocked: Boolean(lock?.lockedUntil && lock.lockedUntil > now()),
      photoVersion: photoVersionFrom(await repository.findPhotoVersions([staffId]), staffId),
    });
  }

  // ---- Reautenticacao (acoes de conta) ----

  // Conta a tentativa ANTES de conferir (bloqueio de 15 min apos 5 falhas) e confere o codigo do
  // app. So o TOTP serve: codigo de recuperacao nunca reautentica (e 401 como qualquer erro).
  async function prepareReauth(staffId, code, at) {
    const attempt = await repository.registerAttempt(
      hashStaffReauthIdentifier(staffId),
      at,
      STAFF_REAUTH_LIMIT,
      "STAFF_REAUTH",
    );
    if (isBlocked(attempt, STAFF_REAUTH_LIMIT)) throw tooManyAttempts(attempt.lockedUntil, at);

    const row = await repository.findStaffById(staffId);
    const result = verifyTotp(openTotpSecret(staffId, row.totpSecretEnc), code.trim(), {
      now: at,
      lastStep: row.totpLastStep,
    });
    return { row, step: result.step, codeOk: result.valid };
  }

  // Executa `work(tx)` na transacao da pessoa depois de consumir o passo do codigo (o mesmo
  // codigo nao serve duas vezes). Devolve o que `work` devolver; REAUTH_FAILED se o passo ja
  // tinha sido usado por outro pedido.
  async function withReauthStep(staffId, step, work) {
    const result = await repository.runStaffTransaction(staffId, async (tx) => {
      if (!(await repository.claimTotpStep(tx, staffId, step))) return { reused: true };
      return { value: await work(tx) };
    });
    if (!result || result.reused) throw reauthFailed();
    return result.value;
  }

  async function changePassword({ staffId, tokenHash, currentPassword, newPassword, code }) {
    const at = now();
    const current = await repository.findStaffById(staffId);
    if (isStaffPasswordTooSimilar(newPassword, current)) {
      throw validationError("newPassword", MESSAGES.passwordSimilar);
    }

    const reauth = await prepareReauth(staffId, code, at);
    const candidate = exceedsPasswordLimits(currentPassword) ? "" : currentPassword;
    const passwordOk =
      (await bcrypt.compare(candidate, reauth.row.passwordHash)) && candidate === currentPassword;
    if (!reauth.codeOk || !passwordOk) throw reauthFailed();

    const passwordHash = await bcrypt.hash(newPassword, env.BCRYPT_COST);
    await withReauthStep(staffId, reauth.step, async (tx) => {
      await repository.updatePasswordHash(tx, staffId, passwordHash);
      await repository.deleteOtherStaffSessions(tx, staffId, tokenHash);
      await recordAudit(tx, {
        action: "staff.password_changed",
        actorStaffId: staffId,
        entityId: staffId,
        now: at,
      });
    });
    await repository.resetLoginAttempts(hashStaffReauthIdentifier(staffId));
  }

  async function regenerateRecoveryCodes({ staffId, code }) {
    const at = now();
    const reauth = await prepareReauth(staffId, code, at);
    if (!reauth.codeOk) throw reauthFailed();

    const codes = generateRecoveryCodes();
    await withReauthStep(staffId, reauth.step, async (tx) => {
      await repository.replaceRecoveryCodes(
        tx,
        staffId,
        codes.map((value) => hashStaffRecoveryCode(staffId, value)),
        at,
      );
      await recordAudit(tx, {
        action: "staff.recovery_codes_regenerated",
        actorStaffId: staffId,
        entityId: staffId,
        now: at,
      });
    });
    await repository.resetLoginAttempts(hashStaffReauthIdentifier(staffId));
    return codes.map(formatRecoveryCode);
  }

  async function revokeOtherSessions({ staffId, tokenHash, code }) {
    const at = now();
    const reauth = await prepareReauth(staffId, code, at);
    if (!reauth.codeOk) throw reauthFailed();

    await withReauthStep(staffId, reauth.step, async (tx) => {
      const count = await repository.deleteOtherStaffSessions(tx, staffId, tokenHash);
      await recordAudit(tx, {
        action: "staff.sessions_revoked",
        actorStaffId: staffId,
        entityId: staffId,
        details: { count },
        now: at,
      });
    });
    await repository.resetLoginAttempts(hashStaffReauthIdentifier(staffId));
  }

  // Reautenticacao das acoes da proprietaria (Equipe): confere o codigo do app dela (nunca o de
  // recuperacao), consome o passo e executa `work(tx)` NA MESMA transacao, de modo que o codigo so
  // e gasto se a acao der certo. Falha de codigo, passo repetido ou bloqueio: 401 REAUTH_FAILED / 429.
  async function withReauth({ staffId, code, work }) {
    const reauth = await prepareReauth(staffId, code, now());
    if (!reauth.codeOk) throw reauthFailed();
    const value = await withReauthStep(staffId, reauth.step, work);
    await repository.resetLoginAttempts(hashStaffReauthIdentifier(staffId));
    return value;
  }

  // ---- Primeiro acesso (convite) ----

  // Todo convite ruim (mal formado, errado, vencido, ja usado, conta desativada) e o mesmo 400.
  async function findInvite(token, at) {
    if (!isWellFormedSessionToken(token)) throw invalidSetupToken();
    const invite = await repository.findValidSetupToken(hashSessionToken(token), at);
    if (!invite || invite.staffUser.disabledAt) throw invalidSetupToken();
    return invite;
  }

  // Gera um segredo TOTP PENDENTE (cifrado na linha do convite); so vira o segundo fator da
  // conta se o codigo certo chegar em setupComplete. Chamar de novo gera outro segredo.
  async function setupStart({ token }) {
    const invite = await findInvite(token, now());
    const secret = generateTotpSecret();
    await repository.savePendingTotpSecret(invite.staffUserId, sealTotpSecret(invite.staffUserId, secret));

    const secretBase32 = base32Encode(secret);
    return {
      staff: { name: invite.staffUser.name, email: invite.staffUser.email },
      totp: {
        secret: secretBase32,
        otpauthUri: buildOtpauthUri({
          secretBase32,
          account: invite.staffUser.email,
          issuer: TOTP_ISSUER,
        }),
      },
    };
  }

  async function setupComplete({ token, password, code, ip }) {
    const at = now();
    const invite = await findInvite(token, at);
    if (isStaffPasswordTooSimilar(password, invite.staffUser)) {
      throw validationError("password", MESSAGES.passwordSimilar);
    }
    if (!invite.pendingTotpSecretEnc) throw invalidTotpCode();

    // O passo que casou fica gravado em totp_last_step: o mesmo codigo nao serve no login.
    const secret = openTotpSecret(invite.staffUserId, invite.pendingTotpSecretEnc);
    const verified = verifyTotp(secret, code.trim(), { now: at, lastStep: null });
    if (!verified.valid) throw invalidTotpCode();

    const passwordHash = await bcrypt.hash(password, env.BCRYPT_COST);
    const codes = generateRecoveryCodes();
    const staffId = invite.staffUserId;

    const done = await repository.runStaffTransaction(staffId, async (tx) => {
      // Uso unico: so um dos pedidos paralelos consome o convite.
      if (!(await repository.consumeSetupToken(tx, staffId, hashSessionToken(token), at))) return false;

      await repository.activateAccount(tx, staffId, {
        passwordHash,
        totpSecretEnc: invite.pendingTotpSecretEnc,
        step: verified.step,
        now: at,
      });
      await repository.replaceRecoveryCodes(
        tx,
        staffId,
        codes.map((value) => hashStaffRecoveryCode(staffId, value)),
        at,
      );
      await recordAudit(tx, {
        action: "staff.setup_completed",
        actorStaffId: staffId,
        entityId: staffId,
        ip,
        now: at,
      });
      return true;
    });
    if (!done) throw invalidSetupToken();

    return { recoveryCodes: codes.map(formatRecoveryCode) };
  }

  // ---- Limpeza (a cada hora, com a do modulo auth) ----

  async function cleanupExpiredStaff(at = now()) {
    const [staffSessions, setupTokens] = await Promise.all([
      repository.deleteExpiredStaffSessions({
        now: at,
        idleCutoff: new Date(at.getTime() - STAFF_SESSION_IDLE_MS),
      }),
      repository.deleteExpiredSetupTokens(at),
    ]);
    return { staffSessions, setupTokens };
  }

  return {
    login,
    logout,
    authenticate,
    getProfile,
    changePassword,
    regenerateRecoveryCodes,
    revokeOtherSessions,
    withReauth,
    setupStart,
    setupComplete,
    cleanupExpiredStaff,
  };
}
