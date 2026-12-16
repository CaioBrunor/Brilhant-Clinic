import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createFixedExpense,
  deleteFixedExpense,
  endFixedExpense,
  fetchEntries,
  fetchFinanceDashboard,
  fetchFixedExpenses,
  fetchIncome,
  updateFixedExpense,
} from './financeApi.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubFetch(data, status = 200) {
  const mock = vi.fn(
    async () => new Response(JSON.stringify({ data }), { status, headers: { 'Content-Type': 'application/json' } }),
  )
  vi.stubGlobal('fetch', mock)
  return mock
}

const lastCall = (mock) => {
  const [url, options] = mock.mock.calls.at(-1)
  return { url, method: options.method ?? 'GET', body: options.body ? JSON.parse(options.body) : null }
}

const fixed = (overrides = {}) => ({
  id: 'f1',
  category: 'Aluguel',
  description: 'Sala da clínica',
  amountCents: 250000,
  dayOfMonth: 5,
  startMonth: '2026-03',
  endMonth: null,
  marketing: false,
  ended: false,
  generatedMonths: 9,
  createdAt: '2026-03-01T12:00:00.000Z',
  updatedAt: '2026-03-01T12:00:00.000Z',
  ...overrides,
})

describe('gastos fixos: leitura', () => {
  it('lista o mês atual e os gastos, só com os campos conhecidos', async () => {
    const mock = stubFetch({ currentMonth: '2026-12', fixedExpenses: [{ ...fixed(), segredo: 'x' }] })

    const result = await fetchFixedExpenses()

    expect(lastCall(mock).url).toBe('/api/admin/finance/fixed-expenses')
    expect(result.currentMonth).toBe('2026-12')
    expect(result.fixedExpenses).toEqual([
      {
        id: 'f1',
        category: 'Aluguel',
        description: 'Sala da clínica',
        amountCents: 250000,
        dayOfMonth: 5,
        startMonth: '2026-03',
        endMonth: null,
        marketing: false,
        ended: false,
        generatedMonths: 9,
      },
    ])
  })

  it.each([
    ['sem o mês atual', { fixedExpenses: [] }],
    ['dia com vírgula', { currentMonth: '2026-12', fixedExpenses: [fixed({ dayOfMonth: 5.5 })] }],
    ['valor que não é inteiro', { currentMonth: '2026-12', fixedExpenses: [fixed({ amountCents: '2500' })] }],
    ['lista que não é lista', { currentMonth: '2026-12', fixedExpenses: 'x' }],
  ])('resposta fora do contrato (%s) vira erro inesperado', async (_label, data) => {
    stubFetch(data)

    await expect(fetchFixedExpenses()).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('gastos fixos: escrita', () => {
  it('cadastrar manda o corpo por POST e devolve o gasto fixo', async () => {
    const mock = stubFetch({ fixedExpense: fixed() }, 201)

    const result = await createFixedExpense({ category: 'Aluguel', amountCents: 250000, dayOfMonth: 5, startMonth: '2026-03' })

    expect(lastCall(mock)).toMatchObject({
      url: '/api/admin/finance/fixed-expenses',
      method: 'POST',
      body: { category: 'Aluguel', amountCents: 250000, dayOfMonth: 5, startMonth: '2026-03' },
    })
    expect(result.id).toBe('f1')
  })

  it('editar manda só o que mudou, por PATCH', async () => {
    const mock = stubFetch({ fixedExpense: fixed({ amountCents: 270000 }) })

    const result = await updateFixedExpense('f1', { amountCents: 270000 })

    expect(lastCall(mock)).toMatchObject({ url: '/api/admin/finance/fixed-expenses/f1', method: 'PATCH', body: { amountCents: 270000 } })
    expect(result.amountCents).toBe(270000)
  })

  it('encerrar usa a rota própria', async () => {
    const mock = stubFetch({ fixedExpense: fixed({ endMonth: '2026-12' }) })

    const result = await endFixedExpense('f1')

    expect(lastCall(mock)).toMatchObject({ url: '/api/admin/finance/fixed-expenses/f1/end', method: 'POST' })
    expect(result.endMonth).toBe('2026-12')
  })

  it('apagar devolve quantos lançamentos saíram', async () => {
    const mock = stubFetch({ removedEntries: 9 })

    expect(await deleteFixedExpense('a/b')).toEqual({ removedEntries: 9 })
    expect(lastCall(mock)).toMatchObject({ url: '/api/admin/finance/fixed-expenses/a%2Fb', method: 'DELETE' })
  })

  it('apagar: resposta sem a contagem é inesperada', async () => {
    stubFetch({})

    await expect(deleteFixedExpense('f1')).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('lançamentos: fixo ou variável', () => {
  const entry = (overrides = {}) => ({
    id: 'e1',
    kind: 'EXPENSE',
    amountCents: 250000,
    occurredOn: '2026-12-05',
    category: 'Aluguel',
    description: null,
    marketing: false,
    appointment: null,
    fixedExpense: { id: 'f1', dayOfMonth: 5 },
    ...overrides,
  })

  it('o filtro de gasto fixo ou variável vai em expenseType', async () => {
    const mock = stubFetch({ entries: [entry()], nextCursor: null })

    await fetchEntries({ month: '2026-12', expenseType: 'FIXED' })

    expect(lastCall(mock).url).toBe('/api/admin/finance/entries?month=2026-12&expenseType=FIXED')
  })

  it('cada lançamento diz de qual gasto fixo veio, ou null', async () => {
    stubFetch({ entries: [entry(), entry({ id: 'e2', fixedExpense: null })], nextCursor: null })

    const { entries } = await fetchEntries({ month: '2026-12' })

    expect(entries[0].fixedExpense).toEqual({ id: 'f1', dayOfMonth: 5 })
    expect(entries[1].fixedExpense).toBeNull()
  })

  it('gasto fixo com dia que não é inteiro é resposta inesperada', async () => {
    stubFetch({ entries: [entry({ fixedExpense: { id: 'f1', dayOfMonth: 'cinco' } })], nextCursor: null })

    await expect(fetchEntries({ month: '2026-12' })).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('dashboard: fixos e variáveis separados', () => {
  const dashboard = (overrides = {}) => ({
    month: '2026-12',
    throughDate: '2026-12-08',
    totals: { revenueCents: 1000, expenseCents: 400, profitCents: 600, fixedExpenseCents: 300, variableExpenseCents: 100 },
    daily: [{ date: '2026-12-01', revenueCents: 1000, expenseCents: 400 }],
    revenueByService: [],
    otherRevenue: { revenueCents: 0, count: 0 },
    expenseByCategory: [
      { category: 'Aluguel', marketing: false, expenseCents: 300, fixedExpenseCents: 300, variableExpenseCents: 0, count: 1 },
      { category: 'Material', marketing: false, expenseCents: 100, fixedExpenseCents: 0, variableExpenseCents: 100, count: 1 },
    ],
    months: [
      { month: '2026-11', revenueCents: 0, expenseCents: 0, profitCents: 0 },
      { month: '2026-12', revenueCents: 1000, expenseCents: 400, profitCents: 600 },
    ],
    missingIncomeCount: 0,
    ...overrides,
  })

  it('traz fixo e variável nos totais e em cada categoria', async () => {
    stubFetch(dashboard())

    const result = await fetchFinanceDashboard({ month: '2026-12' })

    expect(result.totals).toMatchObject({ fixedExpenseCents: 300, variableExpenseCents: 100 })
    expect(result.expenseByCategory[0]).toMatchObject({ category: 'Aluguel', fixedExpenseCents: 300, variableExpenseCents: 0 })
  })

  it.each([
    ['totais sem o fixo', { totals: { revenueCents: 1, expenseCents: 1, profitCents: 0, variableExpenseCents: 1 } }],
    ['categoria sem o variável', { expenseByCategory: [{ category: 'A', marketing: false, expenseCents: 1, fixedExpenseCents: 1, count: 1 }] }],
  ])('resposta fora do contrato (%s) vira erro inesperado', async (_label, overrides) => {
    stubFetch(dashboard(overrides))

    await expect(fetchFinanceDashboard({ month: '2026-12' })).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('valor sugerido: a soma das regiões', () => {
  it('traz de onde veio a sugestão, as regiões com o preço copiado e quantas ficaram sem preço', async () => {
    stubFetch({
      appointmentId: 'a1',
      entry: null,
      suggestedAmountCents: 45000,
      suggestion: {
        source: 'REGIONS',
        regions: [
          { key: 'testa', label: 'Testa', priceCents: 30000 },
          { key: 'nariz', label: 'Nariz', priceCents: 15000 },
          { key: 'queixo', label: 'Queixo', priceCents: null },
        ],
        regionsWithoutPrice: 1,
      },
    })

    const income = await fetchIncome('a1')

    expect(income.suggestedAmountCents).toBe(45000)
    expect(income.suggestion).toEqual({
      source: 'REGIONS',
      regions: [
        { key: 'testa', label: 'Testa', priceCents: 30000 },
        { key: 'nariz', label: 'Nariz', priceCents: 15000 },
        { key: 'queixo', label: 'Queixo', priceCents: null },
      ],
      regionsWithoutPrice: 1,
    })
  })

  it('sem o bloco (consulta sem regiões), a sugestão é null', async () => {
    stubFetch({ appointmentId: 'a1', entry: null, suggestedAmountCents: 15000 })

    expect((await fetchIncome('a1')).suggestion).toBeNull()
  })

  it('região com preço que não é inteiro é resposta inesperada', async () => {
    stubFetch({
      appointmentId: 'a1',
      entry: null,
      suggestedAmountCents: null,
      suggestion: { source: 'REGIONS', regions: [{ key: 'testa', label: 'Testa', priceCents: 'x' }], regionsWithoutPrice: 0 },
    })

    await expect(fetchIncome('a1')).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})
