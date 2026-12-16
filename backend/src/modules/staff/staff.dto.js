// Mapeador explicito da pessoa da equipe (docs/painel-administrativo.md, secao 8.1): a lista do
// que sai esta aqui; nunca o objeto do Prisma espalhado (hash da senha, segredo TOTP e passo
// ficam de fora).
export function staffStatus(row) {
  if (row.disabledAt) return "DISABLED";
  if (!row.passwordHash || !row.totpEnabledAt) return "PENDING_SETUP";
  return "ACTIVE";
}

// Versao da foto de perfil: os milissegundos de staff_photos.updated_at, em texto. Muda a cada
// troca (o service garante que o novo valor e sempre maior) e vai na URL da foto (?v=) para o
// navegador guardar a imagem sem revalidar.
export const photoVersionOf = (updatedAt) => String(updatedAt.getTime());

// Linhas { staffId, updatedAt } de staff_photos -> Map(staffId -> versao).
export function photoVersionsById(rows) {
  return new Map(rows.map((row) => [row.staffId, photoVersionOf(row.updatedAt)]));
}

// A versao de UMA pessoa a partir das linhas lidas (nulo = sem foto).
export const photoVersionFrom = (rows, staffId) => photoVersionsById(rows).get(staffId) ?? null;

// `photoVersion` so sai quando o chamador informa (string, ou null = sem foto): o login nao a traz
// (o painel le a pessoa de /auth/me logo depois).
// `permissions` (so nas respostas da Equipe): nulo na proprietaria (conjunto fixo); na recepcao, as
// liberaveis ligadas em ordem alfabetica.
export function toStaff(row, { codeLocked = false, photoVersion, permissions } = {}) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    status: staffStatus(row),
    firstAccessCompletedAt: row.totpEnabledAt,
    lastLoginAt: row.lastLoginAt,
    failedLoginsSinceLastLogin: row.failedLoginsSinceLastLogin,
    codeLocked,
    photoVersion,
    createdAt: row.createdAt,
    ...(permissions === undefined ? {} : { permissions }),
  };
}
