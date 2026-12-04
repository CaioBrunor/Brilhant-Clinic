// `db` e o PrismaClient ou o cliente de uma transacao ($transaction): assim a linha de auditoria
// entra na MESMA transacao da acao que ela registra.
export function insertAuditLog(db, data) {
  return db.auditLog.create({ data, select: { id: true } });
}

// So o script de retencao chama (com o usuario de banco proprio, que pode apagar).
export async function deleteAuditLogsBefore(db, cutoff) {
  const result = await db.auditLog.deleteMany({ where: { createdAt: { lt: cutoff } } });
  return result.count;
}

// Leitura paginada (mais recentes primeiro). Usa o cliente padrao (leitura, fora de transacao).
// `actor` traz o perfil da pessoa, para a tela dizer quem fez. O IP NAO sai daqui.
export function findAuditEvents(db, { from, to, after, take }) {
  return db.auditLog.findMany({
    where: {
      AND: [
        { createdAt: { gte: from, lt: to } },
        ...(after
          ? [{ OR: [{ createdAt: { lt: after.createdAt } }, { createdAt: after.createdAt, id: { lt: after.id } }] }]
          : []),
      ],
    },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take,
    select: {
      id: true,
      action: true,
      entityType: true,
      entityId: true,
      details: true,
      createdAt: true,
      actor: { select: { id: true, name: true, role: true } },
    },
  });
}
