/*
 * Apoio dos testes de Vendas: uma resposta de GET /api/admin/finance/dashboard no formato do contrato
 * (docs/design-painel-administrativo.md, seção 14), de 29/11/2026.
 */
export const SALES_NOW = new Date('2026-11-29T15:00:00.000Z')

// Em 29/11: receita R$ 9.200,00, gastos R$ 3.100,00 e lucro R$ 6.100,00.
const SPENDING = { 3: [500000, 0], 10: [300000, 200000], 20: [120000, 110000] }

export function monthDaily(month, throughDay, spending = SPENDING) {
  return Array.from({ length: throughDay }, (_, index) => {
    const [revenueCents = 0, expenseCents = 0] = spending[index + 1] ?? []

    return { date: `${month}-${String(index + 1).padStart(2, '0')}`, revenueCents, expenseCents }
  })
}

export const monthTotal = (month, revenueCents, expenseCents) => ({
  month,
  revenueCents,
  expenseCents,
  profitCents: revenueCents - expenseCents,
})

export function dashboardData(overrides = {}) {
  return {
    month: '2026-11',
    throughDate: '2026-11-29',
    totals: { revenueCents: 920000, expenseCents: 310000, profitCents: 610000, fixedExpenseCents: 120000, variableExpenseCents: 190000 },
    daily: monthDaily('2026-11', 29),
    revenueByService: [
      { serviceId: 's2', name: 'Botox', revenueCents: 100000, count: 1 },
      { serviceId: 's1', name: 'Facetas', revenueCents: 500000, count: 3 },
      { serviceId: 's3', name: 'Clareamento dental', revenueCents: 200000, count: 2 },
    ],
    otherRevenue: { revenueCents: 120000, count: 2 },
    expenseByCategory: [
      { category: 'Material', marketing: false, expenseCents: 100000, fixedExpenseCents: 0, variableExpenseCents: 100000, count: 2 },
      { category: 'Instagram', marketing: true, expenseCents: 160000, fixedExpenseCents: 120000, variableExpenseCents: 40000, count: 1 },
      { category: null, marketing: false, expenseCents: 50000, fixedExpenseCents: 0, variableExpenseCents: 50000, count: 1 },
    ],
    months: [
      monthTotal('2026-06', 0, 0),
      monthTotal('2026-07', 300000, 100000),
      monthTotal('2026-08', 0, 0),
      monthTotal('2026-09', 600000, 300000),
      monthTotal('2026-10', 1000000, 400000),
      monthTotal('2026-11', 920000, 310000),
    ],
    missingIncomeCount: 0,
    ...overrides,
  }
}

/** O mesmo mês sem nenhum lançamento, nos seis meses. */
export function emptyDashboardData(overrides = {}) {
  return dashboardData({
    totals: { revenueCents: 0, expenseCents: 0, profitCents: 0, fixedExpenseCents: 0, variableExpenseCents: 0 },
    daily: monthDaily('2026-11', 29, {}),
    revenueByService: [],
    otherRevenue: { revenueCents: 0, count: 0 },
    expenseByCategory: [],
    months: ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'].map((month) => monthTotal(month, 0, 0)),
    ...overrides,
  })
}
