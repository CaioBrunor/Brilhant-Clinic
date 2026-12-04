import { AUDIT_ACTIONS } from "./audit.actions.js";
import { AUDIT_RETENTION_MONTHS } from "./audit.policy.js";
import * as repository from "./audit.repository.js";

const MAX_DETAILS_CHARS = 500; // audit_logs.details VARCHAR(500)

// Grava uma linha de auditoria. `db` = prisma ou o cliente da transacao da acao. Falha (e a acao
// inteira, se estiver na mesma transacao) quando a acao nao existe, os detalhes fogem do esquema
// da acao ou o IP vem num evento que nao e de entrada: e erro de programacao, nao de entrada.
export async function recordAudit(
  db,
  { action, actorStaffId = null, entityId = null, details, ip = null, now },
) {
  const definition = AUDIT_ACTIONS[action];
  if (!definition) throw new Error("Acao de auditoria desconhecida.");

  let serialized = null;
  if (definition.details) {
    const parsed = definition.details.safeParse(details);
    if (!parsed.success) throw new Error(`Detalhes de auditoria invalidos para ${action}.`);
    serialized = JSON.stringify(parsed.data);
    if (serialized.length > MAX_DETAILS_CHARS) throw new Error("Detalhes de auditoria grandes demais.");
  } else if (details !== undefined) {
    throw new Error(`A acao ${action} nao tem detalhes.`);
  }
  if (ip !== null && !definition.ip) throw new Error(`A acao ${action} nao grava IP.`);

  return repository.insertAuditLog(db, {
    action,
    entityType: definition.entityType,
    entityId,
    actorStaffId,
    details: serialized,
    ip,
    ...(now ? { createdAt: now } : {}),
  });
}

// Data de corte da retencao: 12 meses antes de `now`.
export function retentionCutoff(now) {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - AUDIT_RETENTION_MONTHS);
  return cutoff;
}

export function purgeExpiredAudit(db, now) {
  return repository.deleteAuditLogsBefore(db, retentionCutoff(now));
}

const PAGE_SIZE = 50;

const encodeCursor = (row) =>
  Buffer.from(`${row.createdAt.toISOString()}|${row.id}`, "utf8").toString("base64url");

// Mapeador explicito. `actor` traz o PERFIL (para a tela escrever "A recepcao apagou um bloqueio da
// proprietaria"); nulo = sistema, script ou tentativa sem autor identificado. `details` e o JSON que o
// proprio sistema gravou (esquema Zod por acao): nunca nome, telefone, e-mail, valor ou codigo.
function toEvent(row) {
  return {
    id: row.id,
    action: row.action,
    actor: row.actor ? { id: row.actor.id, name: row.actor.name, role: row.actor.role } : null,
    entityType: row.entityType,
    entityId: row.entityId,
    details: row.details ? JSON.parse(row.details) : null,
    createdAt: row.createdAt.toISOString(),
  };
}

// `from` e `to` sao instantes UTC [from, to). O IP existe so na coluna `ip` (eventos de entrada) e
// NAO sai por esta leitura.
export async function listAuditEvents(db, { from, to, cursor }) {
  const rows = await repository.findAuditEvents(db, { from, to, after: cursor ?? null, take: PAGE_SIZE + 1 });
  const page = rows.slice(0, PAGE_SIZE);
  return {
    events: page.map(toEvent),
    nextCursor: rows.length > PAGE_SIZE ? encodeCursor(page[page.length - 1]) : null,
  };
}
