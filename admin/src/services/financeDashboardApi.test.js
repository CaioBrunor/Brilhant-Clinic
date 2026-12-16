import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchFinanceDashboard } from './financeApi.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubFetch(body, status = 200) {
  const mock = vi.fn(
    async () => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } }),
  )
  vi.stubGlobal('fetch', mock)

  return mock
}

const dashboard = (overrides = {}) => ({
  month: '2026-11',
  throughDate: '2026-11-29',
  totals: { revenueCents: 1000, expenseCents: 400, profitCents: 600, fixedExpenseCents: 0, variableExpenseCents: 400 },
  daily: [{ date: '2026-11-01', revenueCents: 1000, expenseCents: 400 }],
  revenueByService: [{ serviceId: 's1', name: 'Botox', revenueCents: 1000, count: 1 }],
  otherRevenue: { revenueCents: 0, count: 0 },
  expenseByCategory: [{ category: null, marketing: false, expenseCents: 400, fixedExpenseCents: 0, variableExpenseCents: 400, count: 1 }],
  months: [
    { month: '2026-10', revenueCents: 0, expenseCents: 0, profitCents: 0 },
    { month: '2026-11', revenueCents: 1000, expenseCents: 400, profitCents: 600 },
  ],
  missingIncomeCount: 2,
  ...overrides,
})

describe('fetchFinanceDashboard', () => {
  it('pede o mês certo, com o sinal de cancelamento, e devolve o dado já conferido', async () => {
    const mock = stubFetch({ data: dashboard() })
    const controller = new AbortController()

    const result = await fetchFinanceDashboard({ month: '2026-11' }, controller.signal)

    const [url, options] = mock.mock.calls[0]
    expect(url).toBe('/api/admin/finance/dashboard?month=2026-11')
    expect(options.signal).toBeInstanceOf(AbortSignal)
    expect(result).toEqual(dashboard())
  })

  it('não repassa campo que o painel não conhece', async () => {
    stubFetch({ data: dashboard({ secret: 'x', totals: { revenueCents: 1000, expenseCents: 400, profitCents: 600, fixedExpenseCents: 0, variableExpenseCents: 400, other: 1 } }) })

    const result = await fetchFinanceDashboard({ month: '2026-11' })

    expect(result).not.toHaveProperty('secret')
    expect(result.totals).not.toHaveProperty('other')
  })

  it('categoria que não é texto vira null e divulgação só vale com true', async () => {
    stubFetch({
      data: dashboard({
        expenseByCategory: [
          { category: '', marketing: 'sim', expenseCents: 400, fixedExpenseCents: 0, variableExpenseCents: 400, count: 1 },
          { category: 'Instagram', marketing: true, expenseCents: 100, fixedExpenseCents: 0, variableExpenseCents: 100, count: 1 },
        ],
      }),
    })

    const result = await fetchFinanceDashboard({ month: '2026-11' })

    expect(result.expenseByCategory).toEqual([
      { category: null, marketing: false, expenseCents: 400, fixedExpenseCents: 0, variableExpenseCents: 400, count: 1 },
      { category: 'Instagram', marketing: true, expenseCents: 100, fixedExpenseCents: 0, variableExpenseCents: 100, count: 1 },
    ])
  })

  it.each([
    ['sem os totais', { totals: null }],
    ['valor com vírgula flutuante', { totals: { revenueCents: 10.5, expenseCents: 0, profitCents: 0 } }],
    ['lista de dias que não é lista', { daily: 'x' }],
    ['dia sem valor', { daily: [{ date: '2026-11-01', revenueCents: 1 }] }],
    ['meses a menos', { months: [] }],
    ['contagem de consultas sem valor negativa', { missingIncomeCount: -1 }],
  ])('resposta fora do contrato (%s) vira erro inesperado', async (_label, overrides) => {
    stubFetch({ data: dashboard(overrides) })

    await expect(fetchFinanceDashboard({ month: '2026-11' })).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })

  it('a recusa do servidor chega como erro da API', async () => {
    stubFetch({ error: { code: 'FORBIDDEN', message: 'Sem permissão.' } }, 403)

    await expect(fetchFinanceDashboard({ month: '2026-11' })).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' })
  })
})
