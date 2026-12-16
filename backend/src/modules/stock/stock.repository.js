import { prisma } from "../../database/prisma.js";

// Acesso ao banco do estoque. As funcoes cujo primeiro parametro e `db` rodam dentro da transacao
// de agenda.repository.runTransaction. A coluna `quantity` so e gravada AQUI (setQuantity e
// addQuantity), sempre com o produto travado (FOR UPDATE) pela transacao de quem chama.
export const defaultDb = prisma;

// `withPrice` (so quem tem finance.view): o valor unitario e dinheiro e nem e lido para os demais.
// `events` traz, no maximo, UM registro que nao seja a quantidade inicial: serve so a `hasMovements`.
function itemSelect({ withPrice }) {
  return {
    id: true,
    name: true,
    active: true,
    unit: true,
    quantity: true,
    quantityKnown: true,
    ...(withPrice ? { unitPriceCents: true } : {}),
    events: { where: { kind: { not: "INITIAL" } }, take: 1, select: { id: true } },
    usages: {
      orderBy: [{ service: { name: "asc" } }, { serviceId: "asc" }],
      select: { perAppointment: true, service: { select: { id: true, name: true } } },
    },
  };
}

export function listItems({ includeInactive, withPrice }) {
  return prisma.stockItem.findMany({
    where: includeInactive ? {} : { active: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: itemSelect({ withPrice }),
  });
}

export const findItem = (db, id, { withPrice }) =>
  db.stockItem.findUnique({ where: { id }, select: itemSelect({ withPrice }) });

export const createItem = (db, data) => db.stockItem.create({ data, select: { id: true } });

// Campos do cadastro (nunca `quantity`).
export const updateItem = (db, id, data) => db.stockItem.update({ where: { id }, data, select: { id: true } });

// Trava a linha do produto: reposicao, correcao, consumo e edicao do mesmo produto viram um depois
// do outro. Quem trava varios usa ordem crescente de id (nunca ha ciclo).
export async function lockItem(db, id) {
  const rows = await db.$queryRaw`SELECT id FROM stock_items WHERE id = ${id} FOR UPDATE`;
  return rows.length > 0;
}

// Estado do produto LIDO DEPOIS da trava (READ COMMITTED enxerga o que a transacao anterior confirmou).
export const readItemState = (db, id) =>
  db.stockItem.findUnique({
    where: { id },
    select: { id: true, name: true, unit: true, quantity: true, quantityKnown: true, active: true, unitPriceCents: true },
  });

// Soma (ou subtrai, com `delta` negativo) na quantidade. Atomico e nunca negativo: a atualizacao so
// vale se a quantidade nao ficar abaixo de 0.
export async function addQuantity(db, id, delta, { markKnown = false } = {}) {
  const result = await db.stockItem.updateMany({
    where: { id, ...(delta < 0 ? { quantity: { gte: -delta } } : {}) },
    data: { quantity: { increment: delta }, ...(markKnown ? { quantityKnown: true } : {}) },
  });
  return result.count === 1;
}

// Define a quantidade (correcao) e a marca como conferida. So vale se ainda for a que a transacao leu.
export async function setQuantity(db, id, { from, to }) {
  const result = await db.stockItem.updateMany({
    where: { id, quantity: from },
    data: { quantity: to, quantityKnown: true },
  });
  return result.count === 1;
}

// Valor unitario (dinheiro): so o service chama, depois de conferir finance.manage.
export const setUnitPrice = (db, id, unitPriceCents) =>
  db.stockItem.update({ where: { id }, data: { unitPriceCents }, select: { id: true } });

// Apaga o produto junto com os registros (so a quantidade inicial pode restar) e os usos (Cascade).
export async function deleteItemWithEvents(db, id) {
  await db.stockEvent.deleteMany({ where: { stockItemId: id } });
  const result = await db.stockItem.deleteMany({ where: { id } });
  return result.count === 1;
}

// ---- Usos por procedimento ----

// Procedimentos ativos entre os ids pedidos (uma consulta so).
export const findActiveServices = (db, ids) =>
  db.service.findMany({ where: { id: { in: ids }, active: true }, select: { id: true } });

// Usos que o produto tem agora (para aceitar, sem mudanca, os de procedimento ja inativo).
export async function findUsagesOf(db, stockItemId) {
  const rows = await db.serviceStockUsage.findMany({
    where: { stockItemId },
    select: { serviceId: true, perAppointment: true },
  });
  return new Map(rows.map((row) => [row.serviceId, row.perAppointment]));
}

// Troca os usos do produto em procedimentos ATIVOS (o conjunto enviado). Os usos ja gravados em
// procedimentos inativos ficam intactos: o painel so edita os ativos, e nada apaga o que a pessoa nao
// ve. O service ja recusou procedimento inativo novo; um inativo igual ao gravado e ignorado aqui.
export async function replaceUsages(db, stockItemId, usages) {
  await db.serviceStockUsage.deleteMany({ where: { stockItemId, service: { active: true } } });
  const keptInactive = new Set((await findUsagesOf(db, stockItemId)).keys());
  const toCreate = usages.filter((usage) => !keptInactive.has(usage.serviceId));
  if (toCreate.length === 0) return;
  await db.serviceStockUsage.createMany({
    data: toCreate.map((usage) => ({
      stockItemId,
      serviceId: usage.serviceId,
      perAppointment: usage.perAppointment,
    })),
  });
}

// (Lidos antes da trava de cada produto; ver o aviso em stock.consumption.js.)
// Usos do procedimento so de produtos ATIVOS e com quantidade conferida, em ordem crescente de id do
// produto (a ordem das travas).
export const findUsagesToConsume = (db, serviceId) =>
  db.serviceStockUsage.findMany({
    where: { serviceId, stockItem: { active: true, quantityKnown: true } },
    orderBy: { stockItemId: "asc" },
    select: { stockItemId: true, perAppointment: true },
  });

// ---- Movimentos ----

export const createMovement = (db, data) => db.stockEvent.create({ data, select: { id: true } });

// Os mais recentes com quantidade (os registros antigos, sem quantidade, nao aparecem). Nunca le a
// consulta nem o paciente: so o nome do procedimento do consumo.
export const listMovements = (db, stockItemId, take) =>
  db.stockEvent.findMany({
    where: { stockItemId, quantityDelta: { not: null } },
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    take,
    select: {
      id: true,
      kind: true,
      quantityDelta: true,
      balanceAfter: true,
      shortfall: true,
      reason: true,
      occurredAt: true,
      service: { select: { name: true } },
    },
  });

export const itemExists = async (db, id) => (await db.stockItem.count({ where: { id } })) === 1;

// Consumos de uma consulta, em ordem crescente de id do produto (para devolver na reabertura).
export const findConsumptionsOf = (db, appointmentId) =>
  db.stockEvent.findMany({
    where: { appointmentId, kind: "CONSUMPTION" },
    orderBy: { stockItemId: "asc" },
    select: { id: true, stockItemId: true, quantityDelta: true },
  });

export async function deleteMovements(db, ids) {
  if (ids.length === 0) return 0;
  const result = await db.stockEvent.deleteMany({ where: { id: { in: ids } } });
  return result.count;
}
