import { MOVEMENT_KIND } from "./stock.policy.js";

// Produto do estoque (docs/painel-administrativo.md, 18.4). Situacao: CHECK = a quantidade veio do
// estoque antigo e ainda nao foi conferida; OUT = acabou (0); IN_STOCK = tem. `hasMovements` = ha
// qualquer registro alem da quantidade inicial. `unitPriceCents` e DINHEIRO: a chave so existe quando
// o chamador tem finance.view (`withPrice`); para os demais ela nem aparece.
export function toStockItem(row, { withPrice }) {
  return {
    id: row.id,
    name: row.name,
    unit: row.unit,
    quantity: row.quantity,
    quantityKnown: row.quantityKnown,
    active: row.active,
    hasMovements: row.events.length > 0,
    status: !row.quantityKnown ? "CHECK" : row.quantity === 0 ? "OUT" : "IN_STOCK",
    usage: row.usages.map((usage) => ({
      serviceId: usage.service.id,
      serviceName: usage.service.name,
      perAppointment: usage.perAppointment,
    })),
    ...(withPrice ? { unitPriceCents: row.unitPriceCents } : {}),
  };
}

// Movimento do historico. NUNCA traz paciente, id da consulta nem valor: so o nome do procedimento.
export function toMovement(row) {
  return {
    id: row.id,
    kind: MOVEMENT_KIND[row.kind],
    delta: row.quantityDelta,
    balanceAfter: row.balanceAfter,
    shortfall: row.shortfall ?? null,
    occurredAt: row.occurredAt.toISOString(),
    serviceName: row.service?.name ?? null,
    reason: row.reason ?? null,
  };
}

// Aviso de produto que acabou com a conclusao da consulta (sem dinheiro, igual para os dois perfis).
export const toStockAlert = ({ itemId, name, unit, shortfall }) => ({
  itemId,
  name,
  unit,
  quantity: 0,
  shortfall,
});
