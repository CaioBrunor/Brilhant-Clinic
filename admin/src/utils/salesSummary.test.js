import { describe, expect, it } from 'vitest'
import {
  buildAsideRow,
  buildExpenseRows,
  buildRevenueRows,
  buildTotalsCards,
  cumulativeSummaryText,
  expenseSummaryText,
  hasDailyData,
  hasLaterEntries,
  isEmptyDashboard,
  monthRangeText,
  monthsSummaryText,
  revenueSummaryText,
} from './salesSummary.js'

const plain = (text) => text.replace(/\u00a0/g, ' ')

const month = (key, revenueCents, expenseCents) => ({
  month: key,
  revenueCents,
  expenseCents,
  profitCents: revenueCents - expenseCents,
})

function dashboard(overrides = {}) {
  return {
    month: '2026-11',
    throughDate: '2026-11-29',
    totals: { revenueCents: 920000, expenseCents: 310000, profitCents: 610000, fixedExpenseCents: 120000, variableExpenseCents: 190000 },
    daily: [{ date: '2026-11-01', revenueCents: 920000, expenseCents: 310000 }],
    revenueByService: [],
    otherRevenue: { revenueCents: 0, count: 0 },
    expenseByCategory: [],
    months: [
      month('2026-06', 0, 0),
      month('2026-07', 0, 0),
      month('2026-08', 0, 0),
      month('2026-09', 0, 0),
      month('2026-10', 1000000, 400000),
      month('2026-11', 920000, 310000),
    ],
    missingIncomeCount: 0,
    ...overrides,
  }
}

const card = (cards, id) => cards.find((item) => item.id === id)

describe('buildTotalsCards: gastos fixos e variáveis', () => {
  it('o cartão de Gastos separa os fixos e os variáveis, com marcas de forma diferente', () => {
    const expense = card(buildTotalsCards(dashboard(), false), 'expense')

    expect(plain(expense.value)).toBe('R$ 3.100,00')
    expect(expense.breakdown.map(({ label, value, marker }) => [label, plain(value), marker])).toEqual([
      ['Gastos fixos', 'R$ 1.200,00', 'solid'],
      ['Gastos variáveis', 'R$ 1.900,00', 'hatched'],
    ])
  })

  it('sem gasto no mês, as duas linhas mostram R$ 0,00', () => {
    const empty = dashboard({ totals: { revenueCents: 0, expenseCents: 0, profitCents: 0, fixedExpenseCents: 0, variableExpenseCents: 0 } })

    expect(card(buildTotalsCards(empty, false), 'expense').breakdown.map(({ value }) => plain(value))).toEqual(['R$ 0,00', 'R$ 0,00'])
  })

  it('só o cartão de Gastos tem a separação', () => {
    const cards = buildTotalsCards(dashboard(), false)

    expect(card(cards, 'revenue').breakdown).toBeUndefined()
    expect(card(cards, 'profit').breakdown).toBeUndefined()
  })
})

describe('buildTotalsCards: mês fechado', () => {
  it('compara cada total com o mês anterior em palavras', () => {
    const cards = buildTotalsCards(dashboard(), false)

    expect(cards.map((item) => item.title)).toEqual(['Receita', 'Gastos', 'Lucro'])
    expect(plain(card(cards, 'revenue').value)).toBe('R$ 9.200,00')
    expect(plain(card(cards, 'revenue').detail)).toBe('R$ 800,00 a menos do que em outubro.')
    expect(plain(card(cards, 'expense').detail)).toBe('R$ 900,00 a menos do que em outubro.')
    expect(plain(card(cards, 'profit').detail)).toBe('R$ 100,00 a mais do que em outubro.')
    expect(plain(card(cards, 'revenue').previous)).toBe('Em outubro: R$ 10.000,00')
    expect(plain(card(cards, 'profit').previous)).toBe('Em outubro: R$ 6.000,00')
  })

  it('valor igual ao do mês anterior diz "Igual a outubro."', () => {
    const cards = buildTotalsCards(
      dashboard({ totals: { revenueCents: 1000000, expenseCents: 400000, profitCents: 600000, fixedExpenseCents: 0, variableExpenseCents: 400000 } }),
      false,
    )

    expect(card(cards, 'revenue').detail).toBe('Igual a outubro.')
  })

  it('base zero no mês anterior também compara', () => {
    const cards = buildTotalsCards(
      dashboard({ months: [...dashboard().months.slice(0, 4), month('2026-10', 0, 0), month('2026-11', 920000, 310000)] }),
      false,
    )

    expect(plain(card(cards, 'revenue').detail)).toBe('R$ 9.200,00 a mais do que em outubro.')
    expect(plain(card(cards, 'revenue').previous)).toBe('Em outubro: R$ 0,00')
  })

  it('lucro negativo: sinal de menos de verdade, frase de prejuízo e diferença com sinal', () => {
    const cards = buildTotalsCards(
      dashboard({
        totals: { revenueCents: 100000, expenseCents: 150000, profitCents: -50000, fixedExpenseCents: 0, variableExpenseCents: 150000 },
        months: [...dashboard().months.slice(0, 4), month('2026-10', 200000, 150000), month('2026-11', 100000, 150000)],
      }),
      false,
    )

    expect(plain(card(cards, 'profit').value)).toBe('−R$ 500,00')
    expect(card(cards, 'profit').phrase).toBe('Prejuízo: os gastos passaram da receita.')
    expect(plain(card(cards, 'profit').detail)).toBe('R$ 1.000,00 a menos do que em outubro.')
    expect(card(cards, 'revenue').phrase).toBe('Tudo o que entrou no mês.')
  })

  it('mês anterior com prejuízo aparece com o sinal', () => {
    const cards = buildTotalsCards(
      dashboard({ months: [...dashboard().months.slice(0, 4), month('2026-10', 100000, 150000), month('2026-11', 920000, 310000)] }),
      false,
    )

    expect(plain(card(cards, 'profit').previous)).toBe('Em outubro: −R$ 500,00')
  })
})

describe('buildTotalsCards: mês em andamento', () => {
  it('não dá veredito e mostra o mês anterior inteiro', () => {
    const cards = buildTotalsCards(dashboard(), true)

    expect(card(cards, 'revenue').detail).toBe('Mês em andamento, até 29/11.')
    expect(plain(card(cards, 'revenue').previous)).toBe('Em outubro, mês inteiro: R$ 10.000,00')
    for (const item of cards) {
      expect(item.detail).not.toMatch(/a mais|a menos|Igual/)
    }
  })
})

describe('linhas dos gráficos de barras', () => {
  it('procedimentos: maior para menor, empate por nome, sem linhas zeradas', () => {
    const rows = buildRevenueRows(
      dashboard({
        revenueByService: [
          { serviceId: 's1', name: 'Botox', revenueCents: 100000, count: 1 },
          { serviceId: 's2', name: 'Facetas', revenueCents: 400000, count: 3 },
          { serviceId: 's3', name: 'Clareamento dental', revenueCents: 100000, count: 2 },
          { serviceId: 's4', name: 'Rinomodelação', revenueCents: 0, count: 0 },
        ],
      }),
    )

    expect(rows.map((row) => row.name)).toEqual(['Facetas', 'Botox', 'Clareamento dental'])
  })

  it('procedimento com consulta mas valor zero ("sem cobrança") continua na lista', () => {
    const rows = buildRevenueRows(
      dashboard({ revenueByService: [{ serviceId: 's1', name: 'Botox', revenueCents: 0, count: 2 }] }),
    )

    expect(rows).toHaveLength(1)
  })

  it('"Ganhos por fora" só existe com valor ou lançamento', () => {
    expect(buildAsideRow(dashboard())).toBeNull()
    expect(buildAsideRow(dashboard({ otherRevenue: { revenueCents: 30000, count: 2 } }))).toMatchObject({
      name: 'Ganhos por fora',
      valueCents: 30000,
      count: 2,
    })
    expect(buildAsideRow(dashboard({ otherRevenue: { revenueCents: 0, count: 1 } }))).not.toBeNull()
  })

  it('categorias: "Sem categoria" para nulo, divulgação marcada, ordem por valor', () => {
    const rows = buildExpenseRows(
      dashboard({
        expenseByCategory: [
          { category: 'Material', marketing: false, expenseCents: 10000, fixedExpenseCents: 0, variableExpenseCents: 10000, count: 2 },
          { category: null, marketing: false, expenseCents: 50000, fixedExpenseCents: 0, variableExpenseCents: 50000, count: 1 },
          { category: 'Instagram', marketing: true, expenseCents: 20000, fixedExpenseCents: 15000, variableExpenseCents: 5000, count: 1 },
          { category: 'Luvas', marketing: false, expenseCents: 0, fixedExpenseCents: 0, variableExpenseCents: 0, count: 0 },
        ],
      }),
    )

    expect(rows.map((row) => row.name)).toEqual(['Sem categoria', 'Instagram', 'Material'])
    expect(rows.map((row) => row.marketing)).toEqual([false, true, false])
  })

  it('cada categoria traz o quanto é fixo e o quanto é variável', () => {
    const rows = buildExpenseRows(
      dashboard({
        expenseByCategory: [{ category: 'Instagram', marketing: true, expenseCents: 20000, fixedExpenseCents: 15000, variableExpenseCents: 5000, count: 1 }],
      }),
    )

    expect(rows[0]).toMatchObject({ valueCents: 20000, fixedCents: 15000, variableCents: 5000 })
  })

  it('a mesma categoria com e sem divulgação gera duas linhas de chaves diferentes', () => {
    const rows = buildExpenseRows(
      dashboard({
        expenseByCategory: [
          { category: 'Anúncios', marketing: true, expenseCents: 20000, fixedExpenseCents: 0, variableExpenseCents: 20000, count: 1 },
          { category: 'Anúncios', marketing: false, expenseCents: 10000, fixedExpenseCents: 0, variableExpenseCents: 10000, count: 1 },
        ],
      }),
    )

    expect(new Set(rows.map((row) => row.id)).size).toBe(2)
  })
})

describe('isEmptyDashboard', () => {
  const empty = dashboard({
    totals: { revenueCents: 0, expenseCents: 0, profitCents: 0, fixedExpenseCents: 0, variableExpenseCents: 0 },
    daily: [{ date: '2026-11-01', revenueCents: 0, expenseCents: 0 }],
    months: dashboard().months.map((item) => month(item.month, 0, 0)),
  })

  it('tudo zerado nos seis meses é mês vazio', () => {
    expect(isEmptyDashboard(empty)).toBe(true)
  })

  it('outros meses com dado: não é vazio (o gráfico 2 aparece)', () => {
    expect(isEmptyDashboard({ ...empty, months: dashboard().months })).toBe(false)
  })

  it('um ganho por fora, uma categoria ou um procedimento tira o mês de vazio', () => {
    expect(isEmptyDashboard({ ...empty, otherRevenue: { revenueCents: 100, count: 1 } })).toBe(false)
    expect(
      isEmptyDashboard({ ...empty, expenseByCategory: [{ category: null, marketing: false, expenseCents: 100, count: 1 }] }),
    ).toBe(false)
    expect(
      isEmptyDashboard({ ...empty, revenueByService: [{ serviceId: 's1', name: 'Botox', revenueCents: 0, count: 1 }] }),
    ).toBe(false)
  })

  it('hasDailyData vê só os dias do mês', () => {
    expect(hasDailyData(empty)).toBe(false)
    expect(hasDailyData(dashboard())).toBe(true)
  })
})

describe('textos-resumo', () => {
  it('o intervalo de meses no mesmo ano e entre anos', () => {
    expect(monthRangeText(dashboard().months)).toBe('junho a novembro de 2026')
    expect(monthRangeText([month('2026-08', 0, 0), month('2027-01', 0, 0)])).toBe('agosto de 2026 a janeiro de 2027')
  })

  it('gráfico 1: acumulado do último dia e aviso de lucro abaixo de zero', () => {
    const points = [
      { date: '2026-11-01', revenueCents: 0, expenseCents: 5000, profitCents: -5000 },
      { date: '2026-11-02', revenueCents: 920000, expenseCents: 310000, profitCents: 610000 },
    ]

    expect(plain(cumulativeSummaryText(points))).toBe(
      'Em 02/11, o acumulado do mês é: receita R$ 9.200,00, gastos R$ 3.100,00 e lucro R$ 6.100,00. O lucro ficou abaixo de zero em parte do mês.',
    )
    expect(cumulativeSummaryText(points.slice(1))).not.toMatch(/abaixo de zero/)
  })

  it('gráfico 2: mês em andamento diz "até 29/11"', () => {
    expect(plain(monthsSummaryText(dashboard(), true))).toBe(
      'Seis meses, de junho a novembro de 2026. Em novembro (até 29/11): receita R$ 9.200,00, gastos R$ 3.100,00, lucro R$ 6.100,00. Todos os meses estão na tabela.',
    )
    expect(monthsSummaryText(dashboard(), false)).toContain('Em novembro: receita')
  })

  it('gráficos 3 e 4: a maior linha e os ganhos por fora', () => {
    const rows = [{ name: 'Facetas', valueCents: 400000 }]

    expect(plain(revenueSummaryText('2026-11', rows, { valueCents: 30000 }))).toBe(
      'Receita de novembro de 2026 por procedimento. A maior é Facetas, R$ 4.000,00. Ganhos por fora: R$ 300,00.',
    )
    expect(revenueSummaryText('2026-11', [], null)).toBe('Receita de novembro de 2026 por procedimento.')
    expect(plain(expenseSummaryText('2026-11', rows))).toBe(
      'Gastos de novembro de 2026 por categoria. A maior é Facetas, R$ 4.000,00.',
    )
  })
})

describe('lançamentos com data depois de hoje', () => {
  it('a soma do dia a dia fechando com os totais não é lançamento futuro', () => {
    expect(hasLaterEntries(dashboard())).toBe(false)
  })

  it('receita ou gasto a mais nos totais do que no dia a dia é lançamento futuro', () => {
    expect(hasLaterEntries(dashboard({ totals: { revenueCents: 930000, expenseCents: 310000, profitCents: 620000 } }))).toBe(true)
    expect(hasLaterEntries(dashboard({ totals: { revenueCents: 920000, expenseCents: 320000, profitCents: 600000 } }))).toBe(true)
  })

  it('só com lançamentos futuros (dia a dia zerado) também é detectado', () => {
    expect(
      hasLaterEntries(
        dashboard({
          daily: [{ date: '2026-11-01', revenueCents: 0, expenseCents: 0 }],
          totals: { revenueCents: 1000, expenseCents: 0, profitCents: 1000 },
        }),
      ),
    ).toBe(true)
  })

  it('os cartões do mês em andamento perdem o "até 29/11" e continuam sem veredito', () => {
    const cards = buildTotalsCards(dashboard(), true, true)

    for (const item of cards) {
      expect(item.detail).toBe('Mês em andamento.')
    }
    expect(plain(card(cards, 'revenue').previous)).toBe('Em outubro, mês inteiro: R$ 10.000,00')
  })
})
