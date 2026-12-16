import { prisma } from "../../database/prisma.js";

// Acesso ao banco do gasto fixo. As funcoes com `db` rodam na transacao de
// agenda.repository.runTransaction; as sem `db` leem fora dela.

export const defaultDb = prisma;

const fixedSelect = {
  id: true,
  category: true,
  description: true,
  amountCents: true,
  dayOfMonth: true,
  startMonth: true,
  endMonth: true,
  marketing: true,
  createdByStaffId: true,
  createdAt: true,
  updatedAt: true,
};

// ---- Leitura ----

// Todos os gastos fixos, com quantos meses ja foram gerados (uma consulta so, sem N+1).
export function listFixedExpenses(db = prisma) {
  return db.fixedExpense.findMany({
    orderBy: [{ category: "asc" }, { id: "asc" }],
    select: { ...fixedSelect, _count: { select: { entries: true } } },
  });
}

export function findFixedExpense(db, id) {
  return db.fixedExpense.findUnique({
    where: { id },
    select: { ...fixedSelect, _count: { select: { entries: true } } },
  });
}

// Pares (gasto, mes) que ja tem lancamento: uma consulta para todos os gastos.
export function listGeneratedMonths(db = prisma) {
  return db.financeEntry.findMany({
    where: { fixedExpenseId: { not: null } },
    select: { fixedExpenseId: true, fixedMonth: true },
  });
}

export function findGeneratedMonthsOf(db, fixedExpenseId) {
  return db.financeEntry.findMany({
    where: { fixedExpenseId },
    select: { fixedMonth: true },
  });
}

// Vigentes = sem fim ou com fim a partir do mes atual (`currentMonth`: Date do dia 1).
export function countCurrentFixedExpenses(db, currentMonth) {
  return db.fixedExpense.count({
    where: { OR: [{ endMonth: null }, { endMonth: { gte: currentMonth } }] },
  });
}

// ---- Travas ----

// Trava o gasto fixo (FOR UPDATE). Devolve se existe. A geracao e a edicao do mesmo gasto viram uma
// depois da outra; com varios gastos, quem chama trava em ordem crescente de id.
export async function lockFixedExpense(db, id) {
  const rows = await db.$queryRaw`SELECT id FROM fixed_expenses WHERE id = ${id} FOR UPDATE`;
  return rows.length > 0;
}

// Serializa os cadastros da mesma pessoa (o teto de 50 vigentes e conferido depois desta trava).
export async function lockStaffRow(db, staffId) {
  await db.$queryRaw`SELECT id FROM staff_users WHERE id = ${staffId} FOR UPDATE`;
}

// ---- Escrita ----

export function createFixedExpense(db, data) {
  return db.fixedExpense.create({ data, select: { id: true } });
}

export function updateFixedExpense(db, id, data) {
  return db.fixedExpense.update({ where: { id }, data, select: { id: true } });
}

// O UNICO ponto que grava `fixed_expense_id` e `fixed_month`: sempre juntos. Os valores sao os
// ATUAIS do gasto; a chave unica (gasto, mes) impede o mesmo mes duas vezes (P2002 = "ja existe",
// tratado por quem chama, FORA da transacao).
export function createGeneratedEntry(db, { expense, month, occurredOn, now }) {
  return db.financeEntry.create({
    data: {
      kind: "EXPENSE",
      amountCents: expense.amountCents,
      occurredOn,
      category: expense.category,
      description: expense.description,
      marketing: expense.marketing,
      createdByStaffId: expense.createdByStaffId,
      fixedExpenseId: expense.id,
      fixedMonth: month,
      createdAt: now,
      updatedAt: now,
    },
    select: { id: true },
  });
}

// Atualiza o lancamento de um mes com os valores novos do gasto. Devolve quantos mudou (0 ou 1).
export async function updateGeneratedEntry(db, { expense, month, occurredOn, now }) {
  const result = await db.financeEntry.updateMany({
    where: { fixedExpenseId: expense.id, fixedMonth: month },
    data: {
      amountCents: expense.amountCents,
      occurredOn,
      category: expense.category,
      description: expense.description,
      marketing: expense.marketing,
      updatedAt: now,
    },
  });
  return result.count;
}

export async function deleteGeneratedEntryOfMonth(db, fixedExpenseId, month) {
  const result = await db.financeEntry.deleteMany({ where: { fixedExpenseId, fixedMonth: month } });
  return result.count;
}

// Apaga o gasto e todos os lancamentos gerados por ele (a chave estrangeira e Restrict).
export async function deleteFixedExpenseWithEntries(db, id) {
  const entries = await db.financeEntry.deleteMany({ where: { fixedExpenseId: id } });
  await db.fixedExpense.delete({ where: { id } });
  return entries.count;
}
