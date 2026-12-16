import { prisma } from "../../database/prisma.js";
import {
  hashStaffCodeFailuresIdentifier,
  hashStaffLoginIdentifier,
  hashStaffReauthIdentifier,
} from "../../utils/crypto.js";

// Acesso ao banco do modulo staff. As funcoes cujo primeiro parametro e `db` rodam dentro da
// transacao aberta por runStaffTransaction (o service so repassa o cliente, sem usar o Prisma).

// Reexporta os contadores de tentativas: sao do modulo auth (tabela login_attempts) e o painel
// usa os mesmos, com identificadores de chave propria.
export {
  findAttempt,
  registerAttempt,
  resetLoginAttempts,
} from "../auth/auth.repository.js";

// Cliente fora de transacao, para as tarefas pos-resposta que gravam auditoria.
export const defaultDb = prisma;

const loginSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  passwordHash: true,
  totpSecretEnc: true,
  totpEnabledAt: true,
  totpLastStep: true,
  lastLoginAt: true,
  failedLoginsSinceLastLogin: true,
  disabledAt: true,
  createdAt: true,
};

// ---- Pessoas ----

export function findStaffByEmail(email) {
  return prisma.staffUser.findUnique({ where: { email }, select: loginSelect });
}

export function findStaffById(id) {
  return prisma.staffUser.findUnique({ where: { id }, select: loginSelect });
}

// Uma recusa de entrada a mais nesta conta (aviso "N tentativas recusadas desde o ultimo acesso").
export function incrementRefusedLogins(staffId) {
  return prisma.staffUser.updateMany({
    where: { id: staffId },
    data: { failedLoginsSinceLastLogin: { increment: 1 } },
  });
}

export async function findUnusedRecoveryCode(staffUserId, codeHash) {
  const row = await prisma.staffRecoveryCode.findFirst({
    where: { staffUserId, codeHash, usedAt: null },
    select: { id: true },
  });
  return row !== null;
}

// ---- Transacao por pessoa ----

// Serializa as operacoes da mesma pessoa (login, troca de senha, novos codigos): trava a linha
// dela. READ COMMITTED: as leituras depois da trava enxergam o que a transacao anterior
// confirmou. `work` devolve o resultado; devolver `null` ou `false` encerra sem alterar nada
// (o service so devolve isso antes de escrever).
export function runStaffTransaction(staffId, work) {
  return prisma.$transaction(
    async (tx) => {
      const locked = await tx.$queryRaw`SELECT id FROM staff_users WHERE id = ${staffId} FOR UPDATE`;
      if (locked.length === 0) return null;
      return work(tx);
    },
    { isolationLevel: "ReadCommitted", maxWait: 5000, timeout: 10000 },
  );
}

export function readLoginState(db, staffId) {
  return db.staffUser.findUnique({
    where: { id: staffId },
    select: {
      lastLoginAt: true,
      failedLoginsSinceLastLogin: true,
      disabledAt: true,
      totpEnabledAt: true,
    },
  });
}

// Consome o passo TOTP: so avanca se for MAIOR que o ultimo aceito. A atualizacao condicional e
// o arbitro entre dois pedidos paralelos com o mesmo codigo: so um muda uma linha.
export async function claimTotpStep(db, staffId, step) {
  const result = await db.staffUser.updateMany({
    where: { id: staffId, OR: [{ totpLastStep: null }, { totpLastStep: { lt: step } }] },
    data: { totpLastStep: step },
  });
  return result.count === 1;
}

// Uso unico do codigo de recuperacao: so muda uma linha se ainda nao foi usado.
export async function claimRecoveryCode(db, staffId, codeHash, now) {
  const result = await db.staffRecoveryCode.updateMany({
    where: { staffUserId: staffId, codeHash, usedAt: null },
    data: { usedAt: now },
  });
  return result.count === 1;
}

export function countUnusedRecoveryCodes(db, staffId) {
  return db.staffRecoveryCode.count({ where: { staffUserId: staffId, usedAt: null } });
}

export function recordLoginSuccess(db, staffId, now) {
  return db.staffUser.update({
    where: { id: staffId },
    data: { lastLoginAt: now, failedLoginsSinceLastLogin: 0 },
    select: { id: true },
  });
}

export function updatePasswordHash(db, staffId, passwordHash) {
  return db.staffUser.update({ where: { id: staffId }, data: { passwordHash }, select: { id: true } });
}

// Troca os codigos de recuperacao: os antigos deixam de valer.
export async function replaceRecoveryCodes(db, staffId, codeHashes, now) {
  await db.staffRecoveryCode.deleteMany({ where: { staffUserId: staffId } });
  await db.staffRecoveryCode.createMany({
    data: codeHashes.map((codeHash) => ({ staffUserId: staffId, codeHash, createdAt: now })),
  });
}

// ---- Sessoes ----

const expiredStaffSessions = (now, idleCutoff) => ({
  OR: [{ expiresAt: { lte: now } }, { lastSeenAt: { lte: idleCutoff } }],
});

// Cria a sessao: apaga a do cookie anterior (rotacao, contra fixacao), as vencidas e as mais
// antigas alem do limite. Roda na transacao do login (linha da pessoa travada).
export async function createStaffSession(
  db,
  { staffId, tokenHash, now, idleCutoff, expiresAt, replacedTokenHash, maxSessions },
) {
  if (replacedTokenHash) await db.staffSession.deleteMany({ where: { tokenHash: replacedTokenHash } });

  await db.staffSession.create({
    data: { staffUserId: staffId, tokenHash, createdAt: now, lastSeenAt: now, expiresAt },
  });
  await db.staffSession.deleteMany({
    where: { staffUserId: staffId, ...expiredStaffSessions(now, idleCutoff) },
  });

  const others = await db.staffSession.findMany({
    where: { staffUserId: staffId, tokenHash: { not: tokenHash } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  const excess = others.length - (maxSessions - 1);
  if (excess > 0) {
    await db.staffSession.deleteMany({
      where: { id: { in: others.slice(0, excess).map((session) => session.id) } },
    });
  }
}

export function findStaffSession(tokenHash) {
  return prisma.staffSession.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      lastSeenAt: true,
      expiresAt: true,
      staffUser: {
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          disabledAt: true,
          passwordHash: true,
          totpEnabledAt: true,
          // Liberacoes da pessoa: relidas junto com a sessao a CADA requisicao (valem na hora).
          permissionGrants: { select: { permission: true } },
        },
      },
    },
  });
}

export function touchStaffSession(id, now) {
  return prisma.staffSession.updateMany({ where: { id }, data: { lastSeenAt: now } });
}

export function deleteStaffSessionById(id) {
  return prisma.staffSession.deleteMany({ where: { id } });
}

export function deleteStaffSessionByTokenHash(tokenHash) {
  return prisma.staffSession.deleteMany({ where: { tokenHash } });
}

export async function deleteOtherStaffSessions(db, staffId, keepTokenHash) {
  const result = await db.staffSession.deleteMany({
    where: { staffUserId: staffId, tokenHash: { not: keepTokenHash } },
  });
  return result.count;
}

// ---- Convite de primeiro acesso ----

export function findValidSetupToken(tokenHash, now) {
  return prisma.staffSetupToken.findFirst({
    where: { tokenHash, expiresAt: { gt: now } },
    select: {
      staffUserId: true,
      pendingTotpSecretEnc: true,
      staffUser: { select: { name: true, email: true, disabledAt: true } },
    },
  });
}

export function savePendingTotpSecret(staffId, sealed) {
  return prisma.staffSetupToken.updateMany({
    where: { staffUserId: staffId },
    data: { pendingTotpSecretEnc: sealed },
  });
}

// Uso unico: o DELETE do convite certo so acerta uma linha, entao so uma das requisicoes
// paralelas conclui o primeiro acesso.
export async function consumeSetupToken(db, staffId, tokenHash, now) {
  const result = await db.staffSetupToken.deleteMany({
    where: { staffUserId: staffId, tokenHash, expiresAt: { gt: now } },
  });
  return result.count === 1;
}

export function activateAccount(db, staffId, { passwordHash, totpSecretEnc, step, now }) {
  return db.staffUser.update({
    where: { id: staffId },
    data: {
      passwordHash,
      totpSecretEnc,
      totpEnabledAt: now,
      totpLastStep: step,
      failedLoginsSinceLastLogin: 0,
    },
    select: { id: true },
  });
}

// ---- Provisionamento (scripts; as rotas de Equipe da fatia B5 reaproveitam) ----

// Transacao sem trava de pessoa (cria conta ou busca por e-mail antes de travar a linha).
export function runTransaction(work) {
  return prisma.$transaction(work, { isolationLevel: "ReadCommitted", maxWait: 5000, timeout: 10000 });
}

export function findStaffForProvisioning(db, email) {
  return db.staffUser.findUnique({
    where: { email },
    select: { id: true, name: true, email: true, role: true, disabledAt: true, totpEnabledAt: true },
  });
}

export function findOwner(db) {
  return db.staffUser.findFirst({ where: { isOwner: true }, select: { id: true } });
}

export function createStaffAccount(db, { name, email, role, isOwner }) {
  return db.staffUser.create({
    data: { name, email, role, ...(isOwner ? { isOwner: true } : {}) },
    select: { id: true, name: true, email: true, role: true },
  });
}

// Um convite ativo por pessoa: o novo substitui o anterior.
export async function replaceSetupToken(db, staffId, { tokenHash, expiresAt, createdByStaffId, now }) {
  await db.staffSetupToken.deleteMany({ where: { staffUserId: staffId } });
  await db.staffSetupToken.create({
    data: { staffUserId: staffId, tokenHash, expiresAt, createdByStaffId, createdAt: now },
    select: { staffUserId: true },
  });
}

// Apaga senha, segundo fator, codigos, sessoes e os bloqueios da conta, e a reativa. Chaves
// derivadas: os contadores sao identificados por HMAC, nunca pelo e-mail ou pelo id em claro.
export async function resetStaffCredentials(db, { id, email }) {
  await db.staffUser.update({
    where: { id },
    data: {
      passwordHash: null,
      totpSecretEnc: null,
      totpEnabledAt: null,
      totpLastStep: null,
      failedLoginsSinceLastLogin: 0,
      disabledAt: null,
    },
    select: { id: true },
  });
  await db.staffSession.deleteMany({ where: { staffUserId: id } });
  await db.staffRecoveryCode.deleteMany({ where: { staffUserId: id } });
  await db.loginAttempt.deleteMany({
    where: {
      identifierHash: {
        in: [
          hashStaffCodeFailuresIdentifier(id),
          hashStaffReauthIdentifier(id),
          hashStaffLoginIdentifier(email),
        ],
      },
    },
  });
}

// ---- Equipe (lista e desativacao) ----

// Toda a equipe, a proprietaria primeiro e depois por nome. Sem hash nem segredo.
export function listStaff() {
  return prisma.staffUser.findMany({
    orderBy: [{ role: "asc" }, { name: "asc" }, { id: "asc" }],
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      passwordHash: true,
      totpEnabledAt: true,
      lastLoginAt: true,
      failedLoginsSinceLastLogin: true,
      disabledAt: true,
      createdAt: true,
    },
  });
}

// Contadores de falhas do segundo fator de varias pessoas de uma vez (uma consulta so, sem N+1).
export function findAttempts(identifierHashes) {
  return prisma.loginAttempt.findMany({
    where: { identifierHash: { in: identifierHashes } },
    select: { identifierHash: true, lockedUntil: true },
  });
}

// Desativa a conta (a conta fica: a auditoria aponta para ela) e encerra TODAS as sessoes e o
// convite pendente. Devolve se mudou (false = ja estava desativada).
export async function disableAccount(db, staffId, now) {
  const result = await db.staffUser.updateMany({
    where: { id: staffId, disabledAt: null },
    data: { disabledAt: now },
  });
  await db.staffSession.deleteMany({ where: { staffUserId: staffId } });
  await db.staffSetupToken.deleteMany({ where: { staffUserId: staffId } });
  // Retencao minima (docs/banco-de-dados.md, 4D.4): conta desativada nao guarda a foto.
  await db.staffPhoto.deleteMany({ where: { staffId } });
  return result.count === 1;
}

// ---- Liberacoes de permissao (so a recepcao; a proprietaria nunca le a tabela) ----

// Trava a linha da pessoa (FOR UPDATE) dentro da transacao: dois salvamentos de permissao ao mesmo
// tempo viram um depois do outro. Devolve se a pessoa existe.
export async function lockStaff(db, staffId) {
  const rows = await db.$queryRaw`SELECT id FROM staff_users WHERE id = ${staffId} FOR UPDATE`;
  return rows.length > 0;
}

export async function findGrants(db, staffId) {
  const rows = await db.staffPermissionGrant.findMany({
    where: { staffUserId: staffId },
    select: { permission: true },
  });
  return rows.map((row) => row.permission);
}

// Liberacoes de varias pessoas de uma vez (uma consulta so, sem N+1): Map(staffId -> [permission]).
export async function findGrantsByStaff(staffIds) {
  const rows = await prisma.staffPermissionGrant.findMany({
    where: { staffUserId: { in: staffIds } },
    select: { staffUserId: true, permission: true },
  });
  const byStaff = new Map();
  for (const row of rows) byStaff.set(row.staffUserId, [...(byStaff.get(row.staffUserId) ?? []), row.permission]);
  return byStaff;
}

export function createGrants(db, staffId, permissions) {
  if (permissions.length === 0) return Promise.resolve();
  return db.staffPermissionGrant.createMany({
    data: permissions.map((permission) => ({ staffUserId: staffId, permission })),
  });
}

export async function deleteGrants(db, staffId, permissions) {
  if (permissions.length === 0) return 0;
  const result = await db.staffPermissionGrant.deleteMany({
    where: { staffUserId: staffId, permission: { in: permissions } },
  });
  return result.count;
}

// ---- Foto de perfil ----
// NUNCA leia `data` fora da rota que serve a imagem: as consultas de equipe so precisam da versao.

// Versoes (updated_at) das fotos de varias pessoas de uma vez, numa consulta so e sem `data`.
export function findPhotoVersions(staffIds) {
  return prisma.staffPhoto.findMany({
    where: { staffId: { in: staffIds } },
    select: { staffId: true, updatedAt: true },
  });
}

// Quando a foto foi guardada (para o service garantir uma versao sempre maior). Sem `data`.
export function findPhotoUpdatedAt(db, staffId) {
  return db.staffPhoto.findUnique({ where: { staffId }, select: { updatedAt: true } });
}

// A foto inteira, so para servir a imagem.
export function findStaffPhoto(staffId) {
  return prisma.staffPhoto.findUnique({
    where: { staffId },
    select: { data: true, mimeType: true, updatedAt: true },
  });
}

// Uma foto por pessoa: enviar de novo troca a anterior.
export function upsertStaffPhoto(db, { staffId, data, mimeType, updatedAt }) {
  const photo = { data, mimeType, byteSize: data.length, updatedAt };
  return db.staffPhoto.upsert({
    where: { staffId },
    create: { staffId, ...photo },
    update: photo,
    select: { staffId: true },
  });
}

// Devolve se havia foto (a remocao so e auditada nesse caso).
export async function deleteStaffPhoto(db, staffId) {
  const result = await db.staffPhoto.deleteMany({ where: { staffId } });
  return result.count > 0;
}

// ---- Limpeza ----

export async function deleteExpiredStaffSessions({ now, idleCutoff }) {
  const result = await prisma.staffSession.deleteMany({ where: expiredStaffSessions(now, idleCutoff) });
  return result.count;
}

export async function deleteExpiredSetupTokens(now) {
  const result = await prisma.staffSetupToken.deleteMany({ where: { expiresAt: { lte: now } } });
  return result.count;
}
