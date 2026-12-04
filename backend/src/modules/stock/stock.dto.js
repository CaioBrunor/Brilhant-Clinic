// Item de estoque (secao 8.1). Situacao pelo ULTIMO registro: "Acabou" = OUT, "Reposto" = IN_STOCK,
// nenhum = NO_RECORD. Sem quantidade, validade, lote, fornecedor nem valor.
export function toStockItem(row) {
  const last = row.events[0] ?? null;
  return {
    id: row.id,
    name: row.name,
    active: row.active,
    status: last === null ? "NO_RECORD" : last.kind === "RAN_OUT" ? "OUT" : "IN_STOCK",
    lastEvent: last ? { id: last.id, kind: last.kind, occurredAt: last.occurredAt.toISOString() } : null,
  };
}
