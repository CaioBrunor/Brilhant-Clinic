import { addDays, previousMonthOf } from "../../utils/clinicTime.js";
import { dateOnly } from "./finance.dto.js";
import { DASHBOARD_MONTHS } from "./finance.policy.js";

// Monta a resposta do dashboard de vendas a partir das linhas AGREGADAS do banco. Funcoes puras:
// nenhum dado de paciente chega aqui (so soma, contagem e nome do procedimento).

const ptCollator = new Intl.Collator("pt-BR");
const compareText = (a, b) => ptCollator.compare(a, b);

// Os `size` meses terminando em `month` (inclusive), do mais antigo ao mais novo. Funciona na
// virada de ano porque anda de mes em mes pelo texto "AAAA-MM".
export function monthWindow(month, size = DASHBOARD_MONTHS) {
  const months = [month];
  while (months.length < size) months.unshift(previousMonthOf(months[0]));
  return months;
}

// Dias de `first` ate `last`, inclusive ("AAAA-MM-DD").
function daysFrom(first, last) {
  const days = [];
  for (let day = first; day <= last; day = addDays(day, 1)) days.push(day);
  return days;
}

// `dayRows`: soma por (dia, tipo) dos ultimos meses, como o banco devolve.
function sumByDay(dayRows) {
  const byDay = new Map();
  for (const row of dayRows) {
    const date = dateOnly(row.occurredOn);
    const day = byDay.get(date) ?? { revenueCents: 0, expenseCents: 0 };
    if (row.kind === "INCOME") day.revenueCents += row.cents;
    else day.expenseCents += row.cents;
    byDay.set(date, day);
  }
  return byDay;
}

const sumMonth = (byDay, month) => {
  const total = { revenueCents: 0, expenseCents: 0 };
  for (const [date, day] of byDay) {
    if (!date.startsWith(month)) continue;
    total.revenueCents += day.revenueCents;
    total.expenseCents += day.expenseCents;
  }
  return { ...total, profitCents: total.revenueCents - total.expenseCents };
};

export function buildDashboard({
  month,
  throughDate,
  dayRows,
  serviceRows,
  otherRevenue,
  expenseGroups,
  missingIncomeCount,
}) {
  const byDay = sumByDay(dayRows);

  // Dias depois de `throughDate` (lancamentos de data futura no mes atual) ficam fora de `daily`,
  // mas entram em `totals`, nas listas e em `months`.
  const daily = daysFrom(`${month}-01`, throughDate).map((date) => ({
    date,
    revenueCents: byDay.get(date)?.revenueCents ?? 0,
    expenseCents: byDay.get(date)?.expenseCents ?? 0,
  }));

  const { revenueCents, expenseCents, profitCents } = sumMonth(byDay, month);
  // Gastos do mes pelo tipo: gerados por gasto fixo e variaveis; a soma e `expenseCents`.
  const fixedExpenseCents = expenseGroups.reduce((sum, group) => sum + group.fixedExpenseCents, 0);

  return {
    month,
    throughDate,
    totals: {
      revenueCents,
      expenseCents,
      fixedExpenseCents,
      variableExpenseCents: expenseCents - fixedExpenseCents,
      profitCents,
    },
    daily,
    revenueByService: serviceRows
      .filter((row) => row.revenueCents > 0)
      .sort((a, b) => b.revenueCents - a.revenueCents || compareText(a.name, b.name) || compareText(a.serviceId, b.serviceId)),
    otherRevenue,
    // Categoria nula continua nula (a tela escreve "Sem categoria"); no empate, ela vem por ultimo.
    expenseByCategory: [...expenseGroups].sort(
      (a, b) =>
        b.expenseCents - a.expenseCents ||
        (a.category === null) - (b.category === null) ||
        compareText(a.category ?? "", b.category ?? "") ||
        Number(a.marketing) - Number(b.marketing),
    ),
    months: monthWindow(month).map((value) => ({ month: value, ...sumMonth(byDay, value) })),
    missingIncomeCount,
  };
}
