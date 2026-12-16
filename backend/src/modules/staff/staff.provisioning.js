import { env } from "../../config/env.js";
import { generateSessionToken, hashSessionToken } from "../../utils/crypto.js";
import { AppError } from "../../utils/errors.js";
import { recordAudit } from "../audit/audit.service.js";
import { DEFAULT_RECEPTION_GRANTS } from "./staff.permissions.js";
import { SETUP_TOKEN_TTL_MS } from "./staff.policy.js";
import * as repository from "./staff.repository.js";
import { parseAccountInput, parseEmailInput } from "./staff.validator.js";

// Criacao e redefinicao de acesso de contas da equipe. Hoje so os scripts do servidor
// (admin:create-owner, admin:reset-access) chamam; as rotas de Equipe (convidar recepcao,
// redefinir acesso) reaproveitam estas funcoes. Nao existe rota que crie ou promova proprietaria.

// O link e montado SEMPRE de ADMIN_ORIGIN, nunca de Host ou X-Forwarded-Host (um cabecalho
// forjado nao desvia o link). O token fica no fragmento (#): o navegador nao o envia ao servidor
// nem no Referer.
export function buildSetupUrl(token) {
  return `${env.ADMIN_ORIGIN}/primeiro-acesso#convite=${token}`;
}

// Cria o convite (12 h, uso unico; no banco so o SHA-256) e devolve o token em claro, que sai
// UMA vez.
async function issueSetupInvite(tx, { staffId, createdByStaffId = null, now }) {
  const token = generateSessionToken();
  const expiresAt = new Date(now.getTime() + SETUP_TOKEN_TTL_MS);
  await repository.replaceSetupToken(tx, staffId, {
    tokenHash: hashSessionToken(token),
    expiresAt,
    createdByStaffId,
    now,
  });
  return { token, setupUrl: buildSetupUrl(token), expiresAt };
}

const isUniqueViolation = (error) => error?.code === "P2002";
const ANAMNESIS_GRANTS = ["anamnesis.fill", "anamnesis.view"]; // ordem alfabetica, como a auditoria

// Cria a proprietaria (conta sem senha e sem segundo fator) e o convite. Recusa se ja existe
// proprietaria; o indice unico de is_owner garante isso no banco tambem.
export async function createOwnerAccount(input, { now = new Date() } = {}) {
  const { name, email } = parseAccountInput(input);

  try {
    return await repository.runTransaction(async (tx) => {
      if (await repository.findOwner(tx)) {
        throw new AppError(409, "OWNER_EXISTS", "Já existe uma proprietária cadastrada.");
      }
      if (await repository.findStaffForProvisioning(tx, email)) {
        throw new AppError(409, "EMAIL_IN_USE", "Já existe uma conta da equipe com este e-mail.");
      }

      const staff = await repository.createStaffAccount(tx, { name, email, role: "OWNER", isOwner: true });
      const invite = await issueSetupInvite(tx, { staffId: staff.id, now });
      await recordAudit(tx, {
        action: "staff.owner_created",
        entityId: staff.id,
        details: { via: "SCRIPT" },
        now,
      });
      return { staff, ...invite };
    });
  } catch (error) {
    // Duas execucoes ao mesmo tempo: o indice unico decidiu.
    if (isUniqueViolation(error)) {
      throw new AppError(409, "OWNER_EXISTS", "Já existe uma proprietária ou uma conta com este e-mail.");
    }
    throw error;
  }
}

// Dados para o script mostrar antes de pedir confirmacao. Nunca devolve hash nem segredo.
export async function findAccountToReset(email) {
  const normalized = parseEmailInput(email);
  const staff = await repository.findStaffForProvisioning(repository.defaultDb, normalized);
  if (!staff) throw new AppError(404, "STAFF_NOT_FOUND", "Nenhuma conta da equipe com este e-mail.");
  return { name: staff.name, email: staff.email, role: staff.role };
}

// Acesso a dado de saude nao sobrevive a desativar nem a redefinir o acesso: remove `anamnesis.view`
// e `anamnesis.fill` da pessoa (as outras liberacoes ficam) e audita o que saiu. Sem nenhuma dessas
// liberacoes, nao grava nada.
export async function revokeAnamnesisGrantsIn(tx, { staffId, actorStaffId = null, now }) {
  const current = await repository.findGrants(tx, staffId);
  const revoked = ANAMNESIS_GRANTS.filter((permission) => current.includes(permission));
  if (revoked.length === 0) return;
  await repository.deleteGrants(tx, staffId, revoked);
  await recordAudit(tx, {
    action: "staff.permissions_changed",
    actorStaffId,
    entityId: staffId,
    details: { granted: [], revoked },
    now,
  });
}

// Dentro de uma transacao: apaga senha, segundo fator, codigos de recuperacao, sessoes e os
// bloqueios (inclusive o de 24 h por codigos errados), reativa a conta e gera um convite novo.
// `via`: SCRIPT (servidor) ou PANEL (proprietaria; `actorStaffId` e o IP dela entram na auditoria).
export async function resetAccessIn(tx, { found, via, actorStaffId = null, ip = null, now }) {
  await repository.resetStaffCredentials(tx, { id: found.id, email: found.email });
  await revokeAnamnesisGrantsIn(tx, { staffId: found.id, actorStaffId, now });
  const invite = await issueSetupInvite(tx, { staffId: found.id, createdByStaffId: actorStaffId, now });
  await recordAudit(tx, {
    action: "staff.access_reset",
    actorStaffId,
    entityId: found.id,
    details: { via },
    ip,
    now,
  });
  return invite;
}

export async function resetStaffAccess({ email, via = "SCRIPT" }, { now = new Date() } = {}) {
  const normalized = parseEmailInput(email);

  return repository.runTransaction(async (tx) => {
    const found = await repository.findStaffForProvisioning(tx, normalized);
    if (!found) throw new AppError(404, "STAFF_NOT_FOUND", "Nenhuma conta da equipe com este e-mail.");

    const invite = await resetAccessIn(tx, { found, via, now });
    return { staff: { id: found.id, name: found.name, email: found.email, role: found.role }, ...invite };
  });
}

// Dentro de uma transacao: cria a conta da RECEPCAO (o perfil nunca vem do pedido), as seis
// liberacoes padrao (sem anamnese) e o convite de 12 h. 409 EMAIL_IN_USE se ja existe conta da equipe com o e-mail (so a proprietaria ve isso).
export async function createReceptionIn(tx, { name, email, actorStaffId, now }) {
  if (await repository.findStaffForProvisioning(tx, email)) {
    throw new AppError(409, "EMAIL_IN_USE", "Já existe uma conta da equipe com este e-mail.");
  }
  const staff = await repository.createStaffAccount(tx, { name, email, role: "RECEPTION", isOwner: false });
  // As seis liberacoes padrao (o que a recepcao ja fazia), na mesma transacao da conta.
  await repository.createGrants(tx, staff.id, DEFAULT_RECEPTION_GRANTS);
  const invite = await issueSetupInvite(tx, { staffId: staff.id, createdByStaffId: actorStaffId, now });
  await recordAudit(tx, { action: "staff.invited", actorStaffId, entityId: staff.id, now });
  return { staff, ...invite };
}
