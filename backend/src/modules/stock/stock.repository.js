import { prisma } from "../../database/prisma.js";

// Acesso ao banco do estoque. As funcoes cujo primeiro parametro e `db` rodam dentro da transacao
// de agenda.repository.runTransaction.
export const defaultDb = prisma;

// O ultimo registro de cada item vem junto (um select so, sem N+1): por data e id decrescentes.
const itemSelect = {
  id: true,
  name: true,
  active: true,
  events: {
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    take: 1,
    select: { id: true, kind: true, occurredAt: true },
  },
};

export function listItems({ includeInactive }) {
  return prisma.stockItem.findMany({
    where: includeInactive ? {} : { active: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: itemSelect,
  });
}

export const findItem = (db, id) => db.stockItem.findUnique({ where: { id }, select: itemSelect });

export const createItem = (db, data) => db.stockItem.create({ data, select: itemSelect });

export const updateItem = (db, id, data) => db.stockItem.update({ where: { id }, data, select: itemSelect });

// Trava a linha do item: "Acabou" duplo e desfazer ao mesmo tempo viram um depois do outro.
export async function lockItem(db, id) {
  const rows = await db.$queryRaw`SELECT id FROM stock_items WHERE id = ${id} FOR UPDATE`;
  return rows.length > 0;
}

export const createEvent = (db, data) => db.stockEvent.create({ data, select: { id: true } });

export const findEvent = (db, id) =>
  db.stockEvent.findUnique({ where: { id }, select: { id: true, kind: true, stockItemId: true } });

// Ultimo registro do item (o unico que "Desfazer" pode apagar).
export const findLastEvent = (db, stockItemId) =>
  db.stockEvent.findFirst({
    where: { stockItemId },
    orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
    select: { id: true, kind: true },
  });

export async function deleteEvent(db, id) {
  const result = await db.stockEvent.deleteMany({ where: { id } });
  return result.count === 1;
}
