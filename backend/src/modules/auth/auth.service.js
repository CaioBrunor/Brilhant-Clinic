import bcrypt from "bcrypt";
import { randomBytes } from "node:crypto";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/errors.js";
import {
  generateSessionToken,
  hashLoginIdentifier,
  hashSessionToken,
  isWellFormedSessionToken,
} from "../../utils/crypto.js";
import {
  LOGIN_ATTEMPT_RETENTION_MS,
  LOGIN_LIMIT,
  MAX_SESSIONS_PER_USER,
  MESSAGES,
  PASSWORD_MAX_BYTES,
  SESSION_IDLE_MS,
  SESSION_TOUCH_INTERVAL_MS,
  isBlocked,
  sessionMaxAgeMs,
} from "./auth.policy.js";
import * as repository from "./auth.repository.js";
import { isWellFormedEmail } from "./auth.validator.js";

// Hash ficticio gerado na inicializacao, com o mesmo custo dos hashes reais. Serve para
// que o login de um e-mail inexistente gaste o mesmo tempo de bcrypt que o de um existente.
const dummyHash = bcrypt.hash(randomBytes(16).toString("hex"), env.BCRYPT_COST);

function isUniqueViolation(error) {
  return error?.code === "P2002";
}

function exceedsPasswordLimits(password) {
  return Buffer.byteLength(password, "utf8") > PASSWORD_MAX_BYTES || password.includes("\u0000");
}

// Resposta identica para e-mail novo e existente (o controller nao diferencia). O bcrypt e
// calculado nos dois casos para o tempo de resposta ficar parecido.
export async function registerPatient({ name, email, phone, password }) {
  const passwordHash = await bcrypt.hash(password, env.BCRYPT_COST);

  if (await repository.userExistsByEmail(email)) return;

  try {
    await repository.createUser({ name, email, phone, passwordHash });
  } catch (error) {
    // Cadastro simultaneo do mesmo e-mail: a outra requisicao venceu; o resultado e o mesmo.
    if (!isUniqueViolation(error)) throw error;
  }
}

export function retryAfterSeconds(lockedUntil, now) {
  // Invariante: quem esta bloqueado tem prazo. Se nao tem, ha um bug ou dado corrompido, e
  // isso nao pode virar um 429 inventado: falha de forma visivel (500 + log).
  if (!lockedUntil) {
    throw new Error("Estado de bloqueio inconsistente: tentativas acima do limite sem prazo.");
  }
  return Math.max(1, Math.ceil((lockedUntil.getTime() - now.getTime()) / 1000));
}

export async function login({ email, password, remember = false, previousToken }) {
  const now = new Date();
  const identifier = hashLoginIdentifier(email);

  // Conta a tentativa (exista a conta ou nao) antes de conferir a senha.
  const attempt = await repository.registerAttempt(identifier, now, LOGIN_LIMIT);
  if (isBlocked(attempt, LOGIN_LIMIT)) {
    throw new AppError(429, "TOO_MANY_ATTEMPTS", MESSAGES.tooManyAttempts, {
      headers: { "Retry-After": String(retryAfterSeconds(attempt.lockedUntil, now)) },
    });
  }

  // E-mail fora do formato do cadastro nunca consulta o banco (a colacao _ci aceitaria
  // variacoes de uma conta real). Segue como falha comum: mesmo bcrypt ficticio e mesmo 401.
  const found = isWellFormedEmail(email) ? await repository.findUserByEmail(email) : null;
  // Igualdade exata, nao a do banco: variacao que so a colacao considera igual nao autentica.
  const user = found?.email === email ? found : null;

  // Senha fora dos limites do bcrypt nunca foi aceita no cadastro: e incorreta. O compare
  // roda mesmo assim, para nao mudar o tempo de resposta.
  const candidate = exceedsPasswordLimits(password) ? "" : password;
  const matches = await bcrypt.compare(candidate, user?.passwordHash ?? (await dummyHash));

  if (!user || !matches || candidate !== password) {
    throw new AppError(401, "INVALID_CREDENTIALS", MESSAGES.invalidCredentials);
  }

  await repository.resetLoginAttempts(identifier);

  // Custo do bcrypt mudou desde o cadastro: aproveita que a senha esta em maos para refazer.
  if (bcrypt.getRounds(user.passwordHash) !== env.BCRYPT_COST) {
    await repository.updatePasswordHash(user.id, await bcrypt.hash(password, env.BCRYPT_COST));
  }

  const token = generateSessionToken();
  await repository.createSession({
    userId: user.id,
    tokenHash: hashSessionToken(token),
    now,
    idleCutoff: new Date(now.getTime() - SESSION_IDLE_MS),
    expiresAt: new Date(now.getTime() + sessionMaxAgeMs(remember)),
    remember,
    replacedTokenHash: isWellFormedSessionToken(previousToken)
      ? hashSessionToken(previousToken)
      : undefined,
    maxSessions: MAX_SESSIONS_PER_USER,
  });

  return { user: toPublicUser(user), token };
}

// Edita nome e/ou telefone do proprio usuario (a rota passa o id da sessao, nunca o do corpo).
export async function updateProfile(userId, changes) {
  return toPublicUser(await repository.updateUserProfile(userId, changes));
}

export async function logout(token) {
  if (!isWellFormedSessionToken(token)) return;
  await repository.deleteSessionByTokenHash(hashSessionToken(token));
}

// Devolve o usuario da sessao ou null. Aplica a expiracao absoluta e, so nas sessoes sem
// "lembre de mim", a de inatividade; renova last_seen_at no maximo a cada
// SESSION_TOUCH_INTERVAL_MS.
export async function authenticate(token) {
  if (!isWellFormedSessionToken(token)) return null;

  const session = await repository.findSessionByTokenHash(hashSessionToken(token));
  if (!session) return null;

  const now = new Date();
  const idleFor = now.getTime() - session.lastSeenAt.getTime();
  const idleTooLong = !session.remember && idleFor >= SESSION_IDLE_MS;
  if (session.expiresAt <= now || idleTooLong) {
    await repository.deleteSessionById(session.id);
    return null;
  }

  if (idleFor >= SESSION_TOUCH_INTERVAL_MS) {
    await repository.touchSession(session.id, now);
  }
  return toPublicUser(session.user);
}

// Rotina de limpeza: sessoes vencidas (absoluta ou, nas sem "lembre de mim", por
// inatividade), contadores de tentativas sem atividade e codigos de recuperacao vencidos.
// Chamada ao iniciar o servidor e a cada hora.
export async function cleanupExpired(now = new Date()) {
  const [sessions, loginAttempts, resetCodes] = await Promise.all([
    repository.deleteExpiredSessions({
      now,
      idleCutoff: new Date(now.getTime() - SESSION_IDLE_MS),
    }),
    repository.deleteStaleLoginAttempts(new Date(now.getTime() - LOGIN_ATTEMPT_RETENTION_MS)),
    repository.deleteExpiredResetCodes(now),
  ]);
  return { sessions, loginAttempts, resetCodes };
}

function toPublicUser({ id, name, email, phone }) {
  return { id, name, email, phone };
}
