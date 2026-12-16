/*
 * O que a tela de Vendas diz em palavras (docs/design-painel-administrativo.md, 14.4, 14.8 e 14.11):
 * os três totais com a comparação com o mês anterior, os textos-resumo dos gráficos e as linhas
 * ordenadas dos gráficos de barras. Funções puras sobre a resposta de /finance/dashboard.
 */
import { salesContent } from '../content/sales.js'
import { formatDayMonth, formatMonthName, formatMonthTitle } from './clinicDate.js'
import { formatMoney } from './money.js'

const content = salesContent
const TOTALS = [
  { id: 'revenue', field: 'revenueCents' },
  { id: 'expense', field: 'expenseCents' },
  { id: 'profit', field: 'profitCents' },
]

function compareWith(current, previous, monthName) {
  const difference = current - previous

  if (difference > 0) {
    return content.totals.more(formatMoney(difference), monthName)
  }

  return difference < 0 ? content.totals.less(formatMoney(-difference), monthName) : content.totals.same(monthName)
}

/**
 * Os cartões Receita, Gastos e Lucro. O mês anterior é o penúltimo de `months`. No mês em andamento
 * (`partial`) não há veredito: comparar 29 dias com um mês inteiro engana, então o cartão só mostra o
 * mês anterior inteiro ao lado. Com lançamentos de data futura (`laterEntries`) o "até 29/11" também sai:
 * os totais já incluem o que vem depois de hoje, então a data de corte seria falsa.
 */
// Gastos fixos (marca cheia) e variáveis (marca hachurada): juntos somam o total do cartão.
const expenseBreakdown = ({ fixedExpenseCents, variableExpenseCents }) => [
  { id: 'fixed', label: content.totals.expense.fixed, value: formatMoney(fixedExpenseCents), marker: 'solid' },
  { id: 'variable', label: content.totals.expense.variable, value: formatMoney(variableExpenseCents), marker: 'hatched' },
]

export function buildTotalsCards(dashboard, partial, laterEntries = false) {
  const previous = dashboard.months.at(-2)
  const previousName = formatMonthName(previous.month)
  const through = formatDayMonth(dashboard.throughDate)
  const partialText = laterEntries ? content.totals.partialUndated : content.totals.partial(through)

  return TOTALS.map(({ id, field }) => {
    const current = dashboard.totals[field]
    const loss = id === 'profit' && current < 0

    return {
      id,
      ...(id === 'expense' && { breakdown: expenseBreakdown(dashboard.totals) }),
      title: content.totals[id].title,
      value: formatMoney(current),
      phrase: loss ? content.totals.profit.loss : content.totals[id].phrase,
      detail: partial ? partialText : compareWith(current, previous[field], previousName),
      previous: partial
        ? content.totals.previousPartial(previousName, formatMoney(previous[field]))
        : content.totals.previous(previousName, formatMoney(previous[field])),
    }
  })
}

const isZero = (row) => row.revenueCents === 0 && row.expenseCents === 0

const byValueThenName = (a, b) => b.valueCents - a.valueCents || a.name.localeCompare(b.name, 'pt-BR')

/** Receita por procedimento, da maior para a menor (empate, por nome); linhas zeradas não aparecem. */
export function buildRevenueRows(dashboard) {
  return dashboard.revenueByService
    .filter((row) => row.revenueCents > 0 || row.count > 0)
    .map((row) => ({ id: row.serviceId, name: row.name, valueCents: row.revenueCents, count: row.count }))
    .sort(byValueThenName)
}

/** "Ganhos por fora": só existe se houver lançamento ou valor. Sempre vai por último, fora da ordem. */
export function buildAsideRow(dashboard) {
  const { revenueCents, count } = dashboard.otherRevenue

  return revenueCents > 0 || count > 0 ? { id: 'aside', name: content.byAside, valueCents: revenueCents, count } : null
}

/** Gastos por categoria, do maior para o menor; categoria nula vira "Sem categoria". */
export function buildExpenseRows(dashboard) {
  return dashboard.expenseByCategory
    .filter((row) => row.expenseCents > 0 || row.count > 0)
    .map((row) => ({
      id: `${row.category ?? ''}:${row.marketing}`,
      name: row.category ?? content.noCategory,
      marketing: row.marketing,
      valueCents: row.expenseCents,
      fixedCents: row.fixedExpenseCents,
      variableCents: row.variableExpenseCents,
      count: row.count,
    }))
    .sort(byValueThenName)
}

/**
 * Há lançamentos com data depois de hoje? O dia a dia (`daily`) para em `throughDate`, mas os totais
 * incluem o mês inteiro: se a soma dos dias não fecha com os totais, o que sobra é de data futura.
 */
export function hasLaterEntries(dashboard) {
  const sum = (field) => dashboard.daily.reduce((total, day) => total + day[field], 0)

  return sum('revenueCents') !== dashboard.totals.revenueCents || sum('expenseCents') !== dashboard.totals.expenseCents
}

/** Algum dia do mês tem lançamento? (Sem isso o gráfico 1 mostra "Nenhum lançamento neste mês.") */
export const hasDailyData = (dashboard) => dashboard.daily.some((day) => !isZero(day))

/** Algum dos seis meses tem lançamento? */
export const hasMonthsData = (dashboard) => dashboard.months.some((month) => !isZero(month))

/** Mês sem nenhum lançamento: totais, dias, procedimentos, ganhos por fora, categorias e os seis meses zerados. */
export function isEmptyDashboard(dashboard) {
  const { totals } = dashboard

  return (
    totals.revenueCents === 0 &&
    totals.expenseCents === 0 &&
    !hasDailyData(dashboard) &&
    !hasMonthsData(dashboard) &&
    buildRevenueRows(dashboard).length === 0 &&
    buildAsideRow(dashboard) === null &&
    buildExpenseRows(dashboard).length === 0
  )
}

/** "junho a novembro de 2026" (ou "agosto de 2026 a janeiro de 2027" quando o ano muda). */
export function monthRangeText(months) {
  const first = months[0].month
  const last = months.at(-1).month

  return first.slice(0, 4) === last.slice(0, 4)
    ? `${formatMonthName(first)} a ${formatMonthTitle(last)}`
    : `${formatMonthTitle(first)} a ${formatMonthTitle(last)}`
}

/** Resumo do gráfico 1, lido por leitor de tela. `points` é o acumulado já calculado. */
export function cumulativeSummaryText(points) {
  const last = points.at(-1)

  return content.cumulative.summary(
    formatDayMonth(last.date),
    formatMoney(last.revenueCents),
    formatMoney(last.expenseCents),
    formatMoney(last.profitCents),
    points.some((point) => point.profitCents < 0),
  )
}

/** Resumo do gráfico 2. */
export function monthsSummaryText(dashboard, partial) {
  const last = dashboard.months.at(-1)

  return content.months.summary(
    monthRangeText(dashboard.months),
    formatMonthName(last.month),
    partial ? formatDayMonth(dashboard.throughDate) : null,
    formatMoney(last.revenueCents),
    formatMoney(last.expenseCents),
    formatMoney(last.profitCents),
  )
}

const topRow = (rows) => (rows.length > 0 ? { name: rows[0].name, value: formatMoney(rows[0].valueCents) } : null)

/** Resumo do gráfico 3. */
export function revenueSummaryText(monthKey, rows, aside) {
  return content.byService.summary(formatMonthTitle(monthKey), topRow(rows), aside ? formatMoney(aside.valueCents) : null)
}

/** Resumo do gráfico 4. */
export function expenseSummaryText(monthKey, rows) {
  return content.byCategory.summary(formatMonthTitle(monthKey), topRow(rows))
}

/**
 * As linhas de um gráfico de barras prontas para desenhar: o valor em reais, a contagem em texto e a
 * parte da maior linha (a mesma escala para as linhas e para "Ganhos por fora", que são comparáveis).
 * `detailFor` escreve a contagem das linhas ordenadas; a de "Ganhos por fora" é sempre "N lançamentos".
 */
export function toBarRows(rows, aside, detailFor) {
  const largest = Math.max(0, aside?.valueCents ?? 0, ...rows.map((row) => row.valueCents))
  const shape = (row, detail) => ({
    id: row.id,
    name: row.name,
    marketing: row.marketing === true,
    detail,
    value: formatMoney(row.valueCents),
    share: largest > 0 ? row.valueCents / largest : 0,
  })

  return {
    rows: rows.map((row) => shape(row, detailFor(row.count))),
    aside: aside ? shape(aside, content.entries(aside.count)) : null,
  }
}
