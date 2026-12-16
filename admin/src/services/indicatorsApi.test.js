import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchFinanceIndicators, fetchIndicators } from './indicatorsApi.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubFetch(data) {
  const mock = vi.fn(async () => new Response(JSON.stringify({ data }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
  vi.stubGlobal('fetch', mock)
  return mock
}

const operational = (overrides = {}) => ({
  attendances: { total: 42, byProfessional: [{ professionalId: 'p1', name: 'Brunna Emanuelly', count: 42 }] },
  absenteeism: { noShow: 3, expected: 40, percent: 8, withoutOutcome: 2 },
  cancellations: { byPatient: 4, byClinic: 1 },
  stockTurnover: { restocks: 3, byItem: [{ itemId: 'i1', name: 'Toxina', restocks: 2 }] },
  nps: { responses: 12, score: 42, promoters: 7, detractors: 2 },
  returnRate: { attendedPatients: 40, returningPatients: 14, percent: 35 },
  ...overrides,
})

const finance = (overrides = {}) => ({
  revenueCents: 1000000,
  missingIncomeCount: 3,
  expenseCents: 400000,
  fixedExpenseCents: 150000,
  variableExpenseCents: 250000,
  profitCents: 600000,
  roiCentsPerReal: 150,
  marketingCents: 85000,
  newPatients: 10,
  cacCents: 8500,
  ...overrides,
})

describe('fetchIndicators', () => {
  it('pede o mês e devolve o mês, o anterior e os dois conjuntos de números', async () => {
    const mock = stubFetch({ month: '2026-11', previousMonth: '2026-10', timeZone: 'America/Fortaleza', current: operational(), previous: operational() })

    const result = await fetchIndicators({ month: '2026-11' })

    expect(mock.mock.calls[0][0]).toBe('/api/admin/indicators?month=2026-11')
    expect(result.month).toBe('2026-11')
    expect(result.previousMonth).toBe('2026-10')
    expect(result.current.attendances.total).toBe(42)
    expect(result.previous.nps.responses).toBe(12)
  })

  it('só deixa passar os campos conhecidos (nada de dinheiro, mesmo que a resposta traga)', async () => {
    stubFetch({
      month: '2026-11',
      previousMonth: '2026-10',
      current: { ...operational(), revenueCents: 987654, cacCents: 1 },
      previous: operational(),
    })

    const { current } = await fetchIndicators({ month: '2026-11' })

    expect(Object.keys(current).sort()).toEqual(['absenteeism', 'attendances', 'cancellations', 'nps', 'returnRate', 'stockTurnover'])
    expect(JSON.stringify(current)).not.toMatch(/987654|revenue|cac/i)
  })

  it('aceita números nulos onde a conta não dá (percentual, nota)', async () => {
    stubFetch({
      month: '2026-11',
      previousMonth: '2026-10',
      current: operational({ absenteeism: { noShow: 0, expected: 0, percent: null, withoutOutcome: 0 }, nps: { responses: 3, score: null, promoters: null, detractors: null } }),
      previous: operational(),
    })

    const { current } = await fetchIndicators({ month: '2026-11' })

    expect(current.absenteeism.percent).toBeNull()
    expect(current.nps).toEqual({ responses: 3, score: null, promoters: null, detractors: null })
  })

  it.each([
    ['sem o conjunto do mês', { month: '2026-11', previousMonth: '2026-10', previous: operational() }],
    ['com atendimentos que não são número', { month: '2026-11', previousMonth: '2026-10', current: operational({ attendances: { total: '42', byProfessional: [] } }), previous: operational() }],
    ['com percentual em texto', { month: '2026-11', previousMonth: '2026-10', current: operational({ returnRate: { attendedPatients: 1, returningPatients: 0, percent: '0' } }), previous: operational() }],
  ])('recusa uma resposta %s', async (_label, data) => {
    stubFetch(data)

    await expect(fetchIndicators({ month: '2026-11' })).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('fetchFinanceIndicators', () => {
  it('pede /finance/indicators do mês e devolve os números em centavos', async () => {
    const mock = stubFetch({ month: '2026-11', previousMonth: '2026-10', current: finance(), previous: finance({ revenueCents: 0 }) })

    const result = await fetchFinanceIndicators({ month: '2026-11' })

    expect(mock.mock.calls[0][0]).toBe('/api/admin/finance/indicators?month=2026-11')
    expect(result.current).toEqual(finance())
    expect(result.previous.revenueCents).toBe(0)
  })

  it('o ROI e o CAC podem ser nulos (sem gastos, sem paciente novo)', async () => {
    stubFetch({ month: '2026-11', previousMonth: '2026-10', current: finance({ roiCentsPerReal: null, cacCents: null, newPatients: 0 }), previous: finance() })

    const { current } = await fetchFinanceIndicators({ month: '2026-11' })

    expect(current.roiCentsPerReal).toBeNull()
    expect(current.cacCents).toBeNull()
  })

  it('o lucro negativo (prejuízo) é aceito', async () => {
    stubFetch({ month: '2026-11', previousMonth: '2026-10', current: finance({ profitCents: -5000 }), previous: finance() })

    expect((await fetchFinanceIndicators({ month: '2026-11' })).current.profitCents).toBe(-5000)
  })

  it('recusa valor em reais com vírgula ou em texto', async () => {
    stubFetch({ month: '2026-11', previousMonth: '2026-10', current: finance({ revenueCents: '10000,50' }), previous: finance() })

    await expect(fetchFinanceIndicators({ month: '2026-11' })).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('fetchFinanceIndicators: fixos e variáveis', () => {
  it.each(['fixedExpenseCents', 'variableExpenseCents'])('sem %s a resposta é inesperada', async (field) => {
    const { [field]: _removed, ...rest } = finance()
    stubFetch({ month: '2026-11', previousMonth: '2026-10', current: rest, previous: finance() })

    await expect(fetchFinanceIndicators({ month: '2026-11' })).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

