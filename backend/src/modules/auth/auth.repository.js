import { prisma } from "../../database/prisma.js";
import { CODE_FAILURES_RETENTION_MS, LOGIN_ATTEMPT_RETENTION_MS, LOGIN_LIMIT } from "./auth.policy.js";

const publicUser = { id: true, name: true, email: true, phone: true };

// ---- Usuarios ----

export function findUserByEmail(email) {
  return prisma.user.findUnique({
    where: { email },
    select: { ...publicUser, passwordHash: true },
  });
}

// So confirma a existencia: nao carrega o hash da senha.
export async function userExistsByEmail(email) {
  const user = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  return user !== null;
}

export function updatePasswordHash(userId, passwordHash) {
  return prisma.user.update({ where: { id: userId }, data: { passwordHash }, select: { id: true } });
}

export function updateUserProfile(userId, data) {
  return prisma.user.update({ where: { id: userId }, data, select: publicUser });
}

export function createUser({ name, email, phone, passwordHash }) {
  return prisma.user.create({
    data: { name, email, phone, passwordHash },
    select: { id: true },
  });
}

export function findPublicUserByEmail(email) {
  return prisma.user.findUnique({ where: { email }, select: publicUser });
}

// ---- Tentativas (login, pedidos de recuperacao de senha e contadores do painel) ----

// Conta UMA tentativa de forma atomica e devolve o estado resultante. A contagem acontece
// ANTES de conferir a senha: assim, tentativas paralelas disputam o mesmo contador e so as
// primeiras `maxFailures` chegam a ser conferidas.
//
// No MySQL/MariaDB, as atribuicoes do ON DUPLICATE KEY UPDATE sao avaliadas da esquerda para
// a direita e enxergam os valores ja atualizados; por isso a ordem abaixo importa
// (failures -> locked_until -> window_started_at). A transacao mantem o lock da linha ate o
// SELECT, para ler exatamente o valor que esta tentativa produziu.
//
// `scope` so serve a retencao na limpeza (login_attempts.scope); o contador e identificado
// apenas por `identifierHash`.
export function registerAttempt(identifierHash, now, limit = LOGIN_LIMIT, scope = "LOGIN") {
  const windowCutoff = new Date(now.getTime() - limit.windowMs);
  const lockUntil = new Date(now.getTime() + limit.lockMs);

  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw`
      INSERT INTO login_attempts (identifier_hash, scope, failures, window_started_at, locked_until, updated_at)
      VALUES (${identifierHash}, ${scope}, 1, ${now}, NULL, ${now})
      ON DUPLICATE KEY UPDATE
        failures = IF(window_started_at <= ${windowCutoff} AND (locked_until IS NULL OR locked_until <= ${now}),
                      1, failures + 1),
        locked_until = IF(failures >= ${limit.maxFailures} AND (locked_until IS NULL OR locked_until <= ${now}),
                          ${lockUntil}, locked_until),
        window_started_at = IF(window_started_at <= ${windowCutoff} AND (locked_until IS NULL OR locked_until <= ${now}),
                               ${now}, window_started_at),
        updated_at = ${now}`;

    return tx.loginAttempt.findUniqueOrThrow({
      where: { identifierHash },
      select: { failures: true, lockedUntil: true },
    });
  });
}

// Estado atual de um contador, sem alterar nada (ou null se nao ha linha).
export function findAttempt(identifierHash) {
  return prisma.loginAttempt.findUnique({
    where: { identifierHash },
    select: { failures: true, lockedUntil: true },
  });
}

export function resetLoginAttempts(identifierHash) {
  return prisma.loginAttempt.deleteMany({ where: { identifierHash } });
}

// ---- Sessoes ----

// Sessao vencida: pela expiracao absoluta ou, so nas que NAO sao "lembradas", por inatividade.
const expiredSessions = (now, idleCutoff) => ({
  OR: [
    { expiresAt: { lte: now } },
    { remember: false, lastSeenAt: { lte: idleCutoff } },
  ],
});

// Cria a sessao nova numa transacao: apaga a sessao do cookie anterior (rotacao) e mantem no
// maximo `maxSessions` sessoes VALIDAS por usuario, apagando as mais antigas.
// A linha do usuario e travada (FOR UPDATE) no inicio para serializar logins simultaneos da
// mesma conta; sem isso, duas transacoes poderiam contar 4 sessoes e criar a 5a e a 6a.
export function createSession({
  userId,
  tokenHash,
  now,
  idleCutoff,
  expiresAt,
  remember,
  replacedTokenHash,
  maxSessions,
}) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

    if (replacedTokenHash) {
      await tx.session.deleteMany({ where: { tokenHash: replacedTokenHash } });
    }

    await tx.session.create({
      data: { userId, tokenHash, createdAt: now, lastSeenAt: now, expiresAt, remember },
    });

    // Sessoes vencidas (absoluta ou ociosas) nao ocupam vaga e sao apagadas aqui mesmo.
    await tx.session.deleteMany({ where: { userId, ...expiredSessions(now, idleCutoff) } });

    const others = await tx.session.findMany({
      where: { userId, tokenHash: { not: tokenHash } },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      select: { id: true },
    });
    const excess = others.length - (maxSessions - 1);
    if (excess > 0) {
      await tx.session.deleteMany({
        where: { id: { in: others.slice(0, excess).map((session) => session.id) } },
      });
    }
  });
}

export function findSessionByTokenHash(tokenHash) {
  return prisma.session.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      lastSeenAt: true,
      expiresAt: true,
      remember: true,
      user: { select: publicUser },
    },
  });
}

export function touchSession(id, now) {
  return prisma.session.updateMany({ where: { id }, data: { lastSeenAt: now } });
}

export function deleteSessionById(id) {
  return prisma.session.deleteMany({ where: { id } });
}

export function deleteSessionByTokenHash(tokenHash) {
  return prisma.session.deleteMany({ where: { tokenHash } });
}

// ---- Recuperacao de senha ----

// Grava o codigo (so o HMAC) do usuario, substituindo o anterior e zerando as tentativas.
// SQL com ON DUPLICATE KEY: o upsert do Prisma no MySQL le e depois grava, e dois pedidos
// simultaneos do mesmo usuario fariam a chave unica estourar.
export function saveResetCode({ userId, codeHash, now, expiresAt }) {
  return prisma.$executeRaw`
    INSERT INTO password_reset_codes (user_id, code_hash, failed_attempts, expires_at, created_at)
    VALUES (${userId}, ${codeHash}, 0, ${expiresAt}, ${now})
    ON DUPLICATE KEY UPDATE
      code_hash = ${codeHash}, failed_attempts = 0, expires_at = ${expiresAt}, created_at = ${now}`;
}

// Gasta UMA das tentativas do codigo ativo, de forma atomica, e devolve o hash para comparar
// (ou null se nao ha codigo valido com tentativas sobrando). Como o login, a tentativa e
// contada ANTES da comparacao: tentativas paralelas disputam o mesmo contador, entao no
// maximo `maxAttempts` palpites chegam a ser comparados. O SELECT roda sempre, haja ou nao
// codigo, para o custo ser parecido para conta sem pedido de codigo.
export function claimResetAttempt(userId, now, maxAttempts) {
  return prisma.$transaction(async (tx) => {
    const claimed = await tx.passwordResetCode.updateMany({
      where: { userId, expiresAt: { gt: now }, failedAttempts: { lt: maxAttempts } },
      data: { failedAttempts: { increment: 1 } },
    });
    const row = await tx.passwordResetCode.findUnique({
      where: { userId },
      select: { codeHash: true },
    });
    return claimed.count === 1 ? row : null;
  });
}

// Apaga o codigo quando as tentativas acabaram (a 5a errada). Idempotente.
export function deleteResetCodeIfExhausted(userId, maxAttempts) {
  return prisma.passwordResetCode.deleteMany({
    where: { userId, failedAttempts: { gte: maxAttempts } },
  });
}

// Devolve a tentativa gasta quando o codigo estava certo mas a senha nova foi recusada: so
// palpite errado conta.
export function refundResetAttempt(userId) {
  return prisma.passwordResetCode.updateMany({
    where: { userId, failedAttempts: { gt: 0 } },
    data: { failedAttempts: { decrement: 1 } },
  });
}

// Conclui a recuperacao numa transacao: consome o codigo (uso unico), grava a senha nova,
// apaga TODAS as sessoes do usuario e zera o bloqueio de login daquele identificador.
// Devolve false, sem alterar nada, se outra requisicao ja consumiu o codigo: o DELETE do
// codigo certo so acerta uma linha, entao so uma das requisicoes paralelas vence.
export function completePasswordReset({ userId, codeHash, passwordHash, loginIdentifier, now }) {
  return prisma.$transaction(async (tx) => {
    const consumed = await tx.passwordResetCode.deleteMany({
      where: { userId, codeHash, expiresAt: { gt: now } },
    });
    if (consumed.count !== 1) return false;

    // Acertar o codigo prova a posse do e-mail: a conta passa a ter o e-mail verificado (revisao
    // de seguranca de 2026-11-20; ajuda no caso de conta criada por terceiro com esse e-mail).
    await tx.user.update({
      where: { id: userId },
      data: { passwordHash, emailVerifiedAt: now },
      select: { id: true },
    });
    await tx.session.deleteMany({ where: { userId } });
    await tx.loginAttempt.deleteMany({ where: { identifierHash: loginIdentifier } });
    return true;
  });
}

// ---- Limpeza ----

export async function deleteExpiredSessions({ now, idleCutoff }) {
  const result = await prisma.session.deleteMany({ where: expiredSessions(now, idleCutoff) });
  return result.count;
}

export async function deleteExpiredResetCodes(now) {
  const result = await prisma.passwordResetCode.deleteMany({ where: { expiresAt: { lte: now } } });
  return result.count;
}

// Apaga contadores sem efeito. NUNCA apaga linha com locked_until no futuro (o bloqueio de 24 h
// da equipe seria perdido); fora isso, a retencao e por escopo: 1 h depois da ultima atividade, e
// 25 h para STAFF_CODE_FAILURES.
export async function deleteStaleLoginAttempts(now) {
  const result = await prisma.loginAttempt.deleteMany({
    where: {
      AND: [
        { OR: [{ lockedUntil: null }, { lockedUntil: { lte: now } }] },
        {
          OR: [
            {
              scope: { not: "STAFF_CODE_FAILURES" },
              updatedAt: { lt: new Date(now.getTime() - LOGIN_ATTEMPT_RETENTION_MS) },
            },
            {
              scope: "STAFF_CODE_FAILURES",
              updatedAt: { lt: new Date(now.getTime() - CODE_FAILURES_RETENTION_MS) },
            },
          ],
        },
      ],
    },
  });
  return result.count;
}
