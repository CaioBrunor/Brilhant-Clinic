import { prisma } from "../../database/prisma.js";

// Acesso ao banco dos indicadores. Sempre AGREGADOS: o banco devolve totais, nunca uma lista de
// pacientes nem de notas. `from` e `to` sao instantes UTC (o mes local da clinica, [from, to)).
// Consultas contam pelo inicio (startsAt); notas, pela data da resposta; estoque, pela data do
// registro; lancamentos, pela data local (occurred_on, coluna DATE).

const count = (group) => group._count._all;

// Pacientes atendidos no mes e quantos ja tinham sido atendidos antes do mes (D16, D17).
// O paciente e reconhecido pelo telefone em E.164: o da conta, ou o do cadastro avulso. Uma
// consulta agregada so, PARAMETRIZADA (tagged template do Prisma, sem SQL montado por texto), sem
// N+1 e sem coluna nova. Consulta sem telefone (dado apagado) nao entra: nao ha como reconhecer.
// "Atendido no mes" = ao menos uma COMPLETED no mes; "voltou" = ja tinha uma COMPLETED antes.
export async function loadPatients({ from, to }) {
  const [row] = await prisma.$queryRaw`
    SELECT COUNT(*) AS attended, COALESCE(SUM(t.was_before), 0) AS returning_total
    FROM (
      SELECT k.phone_key AS phone_key,
             MAX(CASE WHEN k.starts_at < ${from} THEN 1 ELSE 0 END) AS was_before
      FROM (
        SELECT COALESCE(u.phone, a.guest_phone) AS phone_key, a.starts_at AS starts_at
        FROM appointments a
        LEFT JOIN users u ON u.id = a.patient_id
        WHERE a.status = 'COMPLETED' AND a.starts_at < ${to}
      ) k
      WHERE k.phone_key IS NOT NULL
      GROUP BY k.phone_key
      HAVING MAX(CASE WHEN k.starts_at >= ${from} THEN 1 ELSE 0 END) = 1
    ) t`;
  return { attended: Number(row.attended), returning: Number(row.returning_total) };
}

// Notas do mes, so contadas (so as respostas cuja consulta esta COMPLETED agora: a consulta
// reaberta tira a nota da conta, e a nota continua guardada).
async function loadRatingCounts({ from, to }) {
  const base = { createdAt: { gte: from, lt: to }, appointment: { status: "COMPLETED" } };
  const [responses, promoters, detractors] = await Promise.all([
    prisma.appointmentRating.count({ where: base }),
    prisma.appointmentRating.count({ where: { ...base, score: { gte: 9 } } }),
    prisma.appointmentRating.count({ where: { ...base, score: { lte: 6 } } }),
  ]);
  return { responses, promoters, detractors };
}

// Totais do mes SEM dinheiro (indicators.view: proprietaria e recepcao).
export async function loadOperationalTotals({ from, to, now }) {
  const inMonth = { startsAt: { gte: from, lt: to } };
  const [completedGroups, noShow, withoutOutcome, cancelledGroups, restockGroups, ratings, patients] =
    await Promise.all([
      prisma.appointment.groupBy({
        by: ["professionalId"],
        where: { status: "COMPLETED", ...inMonth },
        _count: { _all: true },
      }),
      prisma.appointment.count({ where: { status: "NO_SHOW", ...inMonth } }),
      // Confirmada que ja terminou e ainda nao tem resultado: fora do absenteismo.
      prisma.appointment.count({ where: { status: "CONFIRMED", ...inMonth, endsAt: { lte: now } } }),
      prisma.appointment.groupBy({
        by: ["cancelledBy"],
        where: { status: "CANCELLED", ...inMonth },
        _count: { _all: true },
      }),
      prisma.stockEvent.groupBy({
        by: ["stockItemId"],
        where: { kind: "RESTOCKED", occurredAt: { gte: from, lt: to } },
        _count: { _all: true },
      }),
      loadRatingCounts({ from, to }),
      loadPatients({ from, to }),
    ]);

  const [professionals, items] = await Promise.all([
    prisma.professional.findMany({
      where: { id: { in: completedGroups.map((group) => group.professionalId) } },
      select: { id: true, name: true },
    }),
    prisma.stockItem.findMany({
      where: { id: { in: restockGroups.map((group) => group.stockItemId) } },
      select: { id: true, name: true },
    }),
  ]);
  const nameOf = (rows, id) => rows.find((row) => row.id === id)?.name ?? "";

  const cancelled = (by) => count(cancelledGroups.find((group) => group.cancelledBy === by) ?? { _count: { _all: 0 } });

  return {
    completedByProfessional: completedGroups
      .map((group) => ({
        professionalId: group.professionalId,
        name: nameOf(professionals, group.professionalId),
        count: count(group),
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR") || a.professionalId.localeCompare(b.professionalId)),
    completed: completedGroups.reduce((sum, group) => sum + count(group), 0),
    noShow,
    withoutOutcome,
    cancelledByPatient: cancelled("PATIENT"),
    cancelledByClinic: cancelled("CLINIC"),
    restocksByItem: restockGroups
      .map((group) => ({ itemId: group.stockItemId, name: nameOf(items, group.stockItemId), restocks: count(group) }))
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR") || a.itemId.localeCompare(b.itemId)),
    ratings,
    patients,
  };
}

// Consultas realizadas no mes sem ganho ligado (valor ainda nao informado; o valor 0 conta como
// informado). Tambem alimenta o dashboard de vendas.
export const countMissingIncome = ({ from, to }) =>
  prisma.appointment.count({
    where: { status: "COMPLETED", financeEntry: null, startsAt: { gte: from, lt: to } },
  });

// Totais do mes COM dinheiro (finance.view: so a proprietaria). `firstDate` e `nextDate` sao Date
// UTC de meia-noite (coluna DATE).
export async function loadFinancialTotals({ firstDate, nextDate, from, to }) {
  const inMonth = { gte: firstDate, lt: nextDate };
  const [groups, fixedExpenses, missingIncomeCount, patients] = await Promise.all([
    prisma.financeEntry.groupBy({
      by: ["kind", "marketing"],
      where: { occurredOn: inMonth },
      _sum: { amountCents: true },
    }),
    // Gastos gerados por gasto fixo (o resto dos gastos e variavel). A divulgacao do fixo ja esta
    // em `marketing` do lancamento gerado, entao entra no CAC pelo grupo acima.
    prisma.financeEntry.aggregate({
      where: { kind: "EXPENSE", fixedExpenseId: { not: null }, occurredOn: inMonth },
      _sum: { amountCents: true },
    }),
    countMissingIncome({ from, to }),
    loadPatients({ from, to }),
  ]);

  const sum = (predicate) =>
    groups.filter(predicate).reduce((total, group) => total + (group._sum.amountCents ?? 0), 0);
  return {
    incomeCents: sum((group) => group.kind === "INCOME"),
    expenseCents: sum((group) => group.kind === "EXPENSE"),
    fixedExpenseCents: fixedExpenses._sum.amountCents ?? 0,
    marketingCents: sum((group) => group.kind === "EXPENSE" && group.marketing),
    missingIncomeCount,
    patients,
  };
}
