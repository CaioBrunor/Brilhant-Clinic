import { prisma } from "../../database/prisma.js";
import { appointmentSelect } from "../agenda/agenda.repository.js";

// Acesso ao banco do financeiro. As funcoes cujo primeiro parametro e `db` rodam dentro da
// transacao de agenda.repository.runTransaction. Aqui (e so aqui, com settings/services) o
// dinheiro aparece: as rotas da agenda nunca selecionam a relacao com finance_entries.
export const defaultDb = prisma;

const entrySelect = {
  id: true,
  kind: true,
  amountCents: true,
  occurredOn: true,
  category: true,
  description: true,
  marketing: true,
  createdAt: true,
  updatedAt: true,
  appointmentId: true,
  appointment: {
    select: {
      id: true,
      startsAt: true,
      guestName: true,
      service: { select: { name: true } },
      patient: { select: { name: true } },
    },
  },
};

// ---- Lancamentos ----

// Mes de lancamentos (occurred_on em [first, next)), por data e id decrescentes. `after` = a
// posicao do cursor.
export function findEntries({ first, next, kind, after, take }) {
  const afterCursor = after
    ? [
        {
          OR: [
            { occurredOn: { lt: after.date } },
            { occurredOn: after.date, id: { lt: after.id } },
          ],
        },
      ]
    : [];
  return prisma.financeEntry.findMany({
    where: {
      AND: [{ occurredOn: { gte: first, lt: next } }, ...(kind ? [{ kind }] : []), ...afterCursor],
    },
    orderBy: [{ occurredOn: "desc" }, { id: "desc" }],
    take,
    select: entrySelect,
  });
}

export async function listCategories() {
  const rows = await prisma.financeEntry.findMany({
    where: { category: { not: null } },
    distinct: ["category"],
    orderBy: { category: "asc" },
    take: 200,
    select: { category: true },
  });
  return rows.map((row) => row.category);
}

export const findEntry = (db, id) => db.financeEntry.findUnique({ where: { id }, select: entrySelect });

export const findEntryOfAppointment = (db, appointmentId) =>
  db.financeEntry.findUnique({ where: { appointmentId }, select: entrySelect });

export const createEntry = (db, data) => db.financeEntry.create({ data, select: entrySelect });

export const updateEntry = (db, id, data) =>
  db.financeEntry.update({ where: { id }, data, select: entrySelect });

export async function deleteEntry(db, id) {
  const result = await db.financeEntry.deleteMany({ where: { id } });
  return result.count === 1;
}

// ---- Dashboard de vendas ----

// Somas AGREGADAS no banco para o dashboard; nenhuma linha de lancamento sai daqui e nenhum dado de
// paciente e lido. `windowFirst` e o primeiro dia da janela de meses, `first` e `next` os limites do
// mes pedido ([first, next)): Date UTC de meia-noite (coluna DATE, sem fuso).
// Somas e contagens voltam como Number (alguns bancos devolvem BigInt ou Decimal).
export async function loadDashboardRows({ windowFirst, first, next }) {
  const inMonth = { gte: first, lt: next };
  const [dayGroups, serviceRows, other, expenseGroups] = await Promise.all([
    // Por dia e tipo, na janela toda: servem aos totais, ao diario e aos meses (somados em JS).
    prisma.financeEntry.groupBy({
      by: ["occurredOn", "kind"],
      where: { occurredOn: { gte: windowFirst, lt: next } },
      _sum: { amountCents: true },
    }),
    // Ganhos de consulta por procedimento. O Prisma nao agrupa por campo de relacao, entao e um JOIN
    // parametrizado (tagged template). Escrito em SQL padrao para rodar igual no MySQL e no Postgres:
    // sem crases, sem funcao exclusiva de um banco e sem depender da collation.
    prisma.$queryRaw`
      SELECT a.service_id AS service_id,
             s.name AS service_name,
             SUM(f.amount_cents) AS revenue_cents,
             COUNT(*) AS entry_count
      FROM finance_entries f
      INNER JOIN appointments a ON a.id = f.appointment_id
      INNER JOIN services s ON s.id = a.service_id
      WHERE f.kind = 'INCOME'
        AND f.amount_cents > 0
        AND f.occurred_on >= ${first}
        AND f.occurred_on < ${next}
      GROUP BY a.service_id, s.name`,
    // Ganhos por fora: sem consulta ligada.
    prisma.financeEntry.aggregate({
      where: { kind: "INCOME", appointmentId: null, occurredOn: inMonth },
      _sum: { amountCents: true },
      _count: { _all: true },
    }),
    prisma.financeEntry.groupBy({
      by: ["category", "marketing"],
      where: { kind: "EXPENSE", occurredOn: inMonth },
      _sum: { amountCents: true },
      _count: { _all: true },
    }),
  ]);

  return {
    dayRows: dayGroups.map((group) => ({
      occurredOn: group.occurredOn,
      kind: group.kind,
      cents: Number(group._sum.amountCents ?? 0),
    })),
    serviceRows: serviceRows.map((row) => ({
      serviceId: row.service_id,
      name: row.service_name,
      revenueCents: Number(row.revenue_cents),
      count: Number(row.entry_count),
    })),
    otherRevenue: { revenueCents: Number(other._sum.amountCents ?? 0), count: Number(other._count._all) },
    expenseGroups: expenseGroups.map((group) => ({
      category: group.category,
      marketing: group.marketing,
      expenseCents: Number(group._sum.amountCents ?? 0),
      count: Number(group._count._all),
    })),
  };
}

// ---- Valor da consulta ----

// Trava a linha da consulta: dois "informar valor" ao mesmo tempo viram um depois do outro (um
// ganho por consulta, mesmo com a chave unica).
export async function lockAppointment(db, id) {
  const rows = await db.$queryRaw`SELECT id FROM appointments WHERE id = ${id} FOR UPDATE`;
  return rows.length > 0;
}

// Preco cadastrado do procedimento da consulta (sugestao do valor), ou null.
export async function findSuggestedAmount(db, appointmentId) {
  const row = await db.appointment.findUnique({
    where: { id: appointmentId },
    select: { service: { select: { priceCents: true } } },
  });
  return row ? { found: true, priceCents: row.service.priceCents } : { found: false, priceCents: null };
}

// Consultas realizadas sem ganho ligado (LEFT JOIN por finance_entries.appointment_id unico). O
// `where` usa a relacao, mas o `select` nunca a traz: o formato e o da agenda.
export function findMissingIncome({ from, to, after, take }) {
  const range = from ? [{ startsAt: { gte: from, lt: to } }] : [];
  const afterCursor = after
    ? [
        {
          OR: [
            { startsAt: { gt: after.startsAt } },
            { startsAt: after.startsAt, id: { gt: after.id } },
          ],
        },
      ]
    : [];
  return prisma.appointment.findMany({
    where: { AND: [{ status: "COMPLETED", financeEntry: null }, ...range, ...afterCursor] },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    take,
    select: appointmentSelect,
  });
}
