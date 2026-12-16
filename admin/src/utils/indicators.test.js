import { describe, expect, it } from 'vitest'
import { buildCommercialCards, buildFinancialCards, buildOperationalCards } from './indicators.js'

const plain = (text) => text.replace(/ /g, ' ')

const operational = (overrides = {}) => ({
  attendances: { total: 42, byProfessional: [{ professionalId: 'p1', name: 'Brunna Emanuelly', count: 42 }] },
  absenteeism: { noShow: 3, expected: 40, percent: 8, withoutOutcome: 2 },
  cancellations: { byPatient: 4, byClinic: 1 },
  stockTurnover: { restocks: 3, byItem: [{ itemId: 'i1', name: 'Toxina', restocks: 2 }, { itemId: 'i2', name: 'Luvas', restocks: 1 }, { itemId: 'i3', name: 'Seringa', restocks: 0 }] },
  nps: { responses: 12, score: 42, promoters: 7, detractors: 2 },
  returnRate: { attendedPatients: 40, returningPatients: 14, percent: 35 },
  ...overrides,
})

const finance = (overrides = {}) => ({
  revenueCents: 1234567,
  missingIncomeCount: 3,
  expenseCents: 400000,
  fixedExpenseCents: 150000,
  variableExpenseCents: 250000,
  profitCents: 834567,
  roiCentsPerReal: 150,
  marketingCents: 85000,
  newPatients: 10,
  cacCents: 8500,
  ...overrides,
})

const byId = (cards) => Object.fromEntries(cards.map((card) => [card.id, card]))

describe('buildOperationalCards', () => {
  const cards = byId(buildOperationalCards({ current: operational(), previous: operational({ attendances: { total: 38, byProfessional: [] } }), previousMonth: '2026-10' }))

  it('são quatro cartões, na ordem do plano', () => {
    expect(Object.keys(cards)).toEqual(['attendances', 'absenteeism', 'cancellations', 'stockTurnover'])
  })

  it('atendimentos: total, frase, uma linha por profissional e o mês anterior', () => {
    expect(cards.attendances).toMatchObject({
      title: 'Atendimentos realizados',
      value: '42',
      phrase: 'Consultas marcadas como realizadas no mês.',
      list: [{ label: 'Brunna Emanuelly', value: '42' }],
      previous: 'Em outubro: 38',
    })
  })

  it('faltas: a porcentagem, "3 faltas em 40 consultas..." e o aviso das sem resultado', () => {
    expect(cards.absenteeism.value).toBe('8%')
    expect(cards.absenteeism.phrase).toBe('3 faltas em 40 consultas que deveriam ter acontecido.')
    expect(cards.absenteeism.note).toBe('2 consultas ainda sem resultado não entram na conta.')
  })

  it('faltas sem base: "—" e o motivo, nunca um zero inventado', () => {
    const none = byId(buildOperationalCards({ current: operational({ absenteeism: { noShow: 0, expected: 0, percent: null, withoutOutcome: 0 } }), previous: operational(), previousMonth: '2026-10' }))

    expect(none.absenteeism.value).toBeNull()
    expect(none.absenteeism.phrase).toBe('Nenhuma consulta com resultado no mês.')
    expect(none.absenteeism.note).toBeUndefined()
  })

  it('faltas no singular', () => {
    const one = byId(buildOperationalCards({ current: operational({ absenteeism: { noShow: 1, expected: 1, percent: 100, withoutOutcome: 1 } }), previous: operational(), previousMonth: '2026-10' }))

    expect(one.absenteeism.phrase).toBe('1 falta em 1 consulta que deveria ter acontecido.')
    expect(one.absenteeism.note).toBe('1 consulta ainda sem resultado não entra na conta.')
  })

  it('cancelamentos: o total, separados por quem cancelou', () => {
    expect(cards.cancellations.value).toBe('5')
    expect(cards.cancellations.phrase).toBe('Consultas canceladas no mês: 4 pelo paciente, 1 pela clínica.')
  })

  it('giro: o total e só os itens repostos ("2 vezes", "1 vez")', () => {
    expect(cards.stockTurnover.value).toBe('3')
    expect(cards.stockTurnover.list).toEqual([
      { label: 'Toxina', value: '2 vezes' },
      { label: 'Luvas', value: '1 vez' },
    ])
  })

  it('o mês anterior sem dado vira "—"', () => {
    const none = byId(buildOperationalCards({ current: operational(), previous: operational({ absenteeism: { noShow: 0, expected: 0, percent: null, withoutOutcome: 0 } }), previousMonth: '2026-10' }))

    expect(none.absenteeism.previous).toBe('Em outubro: —')
  })

  it('nenhum cartão operacional traz dinheiro', () => {
    expect(JSON.stringify(cards)).not.toMatch(/R\$/)
  })
})

describe('buildCommercialCards (sem dinheiro)', () => {
  const build = (current, closed = true, previous = operational()) =>
    byId(buildCommercialCards({ current, previous, previousMonth: '2026-10', closed }))

  it('NPS de mês encerrado: o número e a frase do cálculo', () => {
    const { nps } = build(operational())

    expect(nps.value).toBe('42')
    expect(nps.phrase).toBe('De 12 respostas, 7 dariam nota 9 ou 10 e 2 dariam de 0 a 6. O número é a porcentagem do primeiro grupo menos a do segundo.')
    expect(nps.previous).toBe('Em outubro: 42')
  })

  it('NPS negativo leva o sinal de menos', () => {
    expect(build(operational({ nps: { responses: 10, score: -30, promoters: 1, detractors: 4 } })).nps.value).toBe('−30')
  })

  it('NPS do mês ABERTO: nunca mostra a nota, só quantas respostas há, mesmo que a API a mande', () => {
    const { nps } = build(operational({ nps: { responses: 8, score: 55, promoters: 6, detractors: 1 } }), false)

    expect(nps.value).toBeNull()
    expect(nps.phrase).toBe('8 respostas até agora. A nota aparece quando o mês terminar.')
    expect(JSON.stringify(nps)).not.toMatch(/55|promot|dariam/)
  })

  it('NPS do mês aberto com uma resposta, no singular', () => {
    expect(build(operational({ nps: { responses: 1, score: null, promoters: null, detractors: null } }), false).nps.phrase).toBe(
      '1 resposta até agora. A nota aparece quando o mês terminar.',
    )
  })

  it('NPS de mês encerrado com menos de 5 respostas: "—" e "Poucas respostas", sem contagem por grupo', () => {
    const { nps } = build(operational({ nps: { responses: 3, score: null, promoters: null, detractors: null } }))

    expect(nps.value).toBeNull()
    expect(nps.phrase).toBe('Poucas respostas no mês (3). A nota aparece a partir de 5.')
  })

  it('NPS de mês encerrado com menos de 5 respostas NUNCA mostra nota, mesmo que a API a mande', () => {
    const { nps } = build(operational({ nps: { responses: 4, score: 75, promoters: 3, detractors: 0 } }))

    expect(nps.value).toBeNull()
    expect(nps.phrase).toBe('Poucas respostas no mês (4). A nota aparece a partir de 5.')
  })

  it('retorno: a porcentagem e "14 dos 40 pacientes...", mais os pacientes novos', () => {
    const { returnRate } = build(operational())

    expect(returnRate.value).toBe('35%')
    expect(returnRate.phrase).toBe('14 dos 40 pacientes atendidos no mês já tinham sido atendidos antes.')
    expect(returnRate.detail).toBe('Pacientes novos no mês: 26.')
    expect(returnRate.note).toBeUndefined()
  })

  it('retorno sem pacientes atendidos: "—" e o motivo', () => {
    const { returnRate } = build(operational({ returnRate: { attendedPatients: 0, returningPatients: 0, percent: null } }))

    expect(returnRate.value).toBeNull()
    expect(returnRate.phrase).toBe('Nenhum paciente atendido no mês.')
    expect(returnRate.detail).toBeUndefined()
  })

  it('só os cartões sem dinheiro: sem o CAC', () => {
    expect(Object.keys(build(operational()))).toEqual(['nps', 'returnRate'])
  })
})

describe('buildCommercialCards (com o CAC, só da proprietária)', () => {
  const cards = (financeCurrent, financePrevious = finance()) =>
    byId(
      buildCommercialCards({
        current: operational(),
        previous: operational(),
        previousMonth: '2026-10',
        closed: true,
        finance: { current: financeCurrent, previous: financePrevious },
      }),
    )

  it('o CAC é o terceiro cartão: gasto de divulgação ÷ pacientes novos', () => {
    const { cac } = cards(finance())

    expect(Object.keys(cards(finance()))).toEqual(['nps', 'returnRate', 'cac'])
    expect(plain(cac.value)).toBe('R$ 85,00')
    expect(plain(cac.phrase)).toBe('R$ 850,00 em divulgação ÷ 10 pacientes novos.')
    expect(plain(cac.previous)).toBe('Em outubro: R$ 85,00')
  })

  it('sem paciente novo: "—" e o motivo', () => {
    const { cac } = cards(finance({ newPatients: 0, cacCents: null }))

    expect(cac.value).toBeNull()
    expect(cac.phrase).toBe('Sem pacientes novos no mês.')
  })

  it('sem gasto de divulgação, mas com paciente novo: R$ 0,00 e o aviso', () => {
    const { cac } = cards(finance({ marketingCents: 0, cacCents: 0 }))

    expect(plain(cac.value)).toBe('R$ 0,00')
    expect(cac.phrase).toBe('Nenhum gasto com divulgação lançado no mês.')
  })
})

describe('buildFinancialCards (só da proprietária)', () => {
  const cards = byId(buildFinancialCards({ current: finance(), previous: finance({ revenueCents: 1000000 }), previousMonth: '2026-10' }))

  it('são quatro cartões: receita, gastos, lucro e ROI', () => {
    expect(Object.keys(cards)).toEqual(['revenue', 'expenses', 'profit', 'roi'])
  })

  it('receita em reais, com o aviso das consultas sem valor e o mês anterior', () => {
    expect(plain(cards.revenue.value)).toBe('R$ 12.345,67')
    expect(cards.revenue.phrase).toBe('Tudo o que entrou no mês: consultas e outros ganhos lançados.')
    expect(cards.revenue.note).toBe('3 consultas realizadas ainda sem valor: a receita pode estar incompleta.')
    expect(plain(cards.revenue.previous)).toBe('Em outubro: R$ 10.000,00')
  })

  it('receita sem consultas sem valor: sem aviso', () => {
    const none = byId(buildFinancialCards({ current: finance({ missingIncomeCount: 0 }), previous: finance(), previousMonth: '2026-10' }))

    expect(none.revenue.note).toBeUndefined()
  })

  it('gastos e lucro', () => {
    expect(plain(cards.expenses.value)).toBe('R$ 4.000,00')
    expect(cards.expenses.phrase).toBe('Tudo o que saiu no mês, pelos gastos lançados.')
    expect(plain(cards.profit.value)).toBe('R$ 8.345,67')
    expect(cards.profit.phrase).toBe('Receita menos gastos.')
  })

  it('gastos separam fixos e variáveis (a soma é o total), com marcas de forma diferente', () => {
    expect(cards.expenses.breakdown.map(({ label, value, marker }) => [label, plain(value), marker])).toEqual([
      ['Gastos fixos', 'R$ 1.500,00', 'solid'],
      ['Gastos variáveis', 'R$ 2.500,00', 'hatched'],
    ])
  })

  it('sem gastos lançados, a frase diz isso', () => {
    const none = byId(buildFinancialCards({ current: finance({ expenseCents: 0, roiCentsPerReal: null }), previous: finance(), previousMonth: '2026-10' }))

    expect(none.expenses.phrase).toBe('Sem gastos lançados no mês.')
  })

  it('prejuízo: o número leva o sinal de menos e a frase diz "prejuízo"', () => {
    const loss = byId(buildFinancialCards({ current: finance({ profitCents: -5000 }), previous: finance(), previousMonth: '2026-10' }))

    expect(plain(loss.profit.value)).toBe('−R$ 50,00')
    expect(loss.profit.phrase).toBe('Prejuízo: os gastos passaram da receita.')
  })

  it('ROI: reais por R$ 1 gasto, com a conta na frase', () => {
    expect(plain(cards.roi.value)).toBe('R$ 1,50')
    expect(plain(cards.roi.phrase)).toBe('Para cada R$ 1 gasto no mês, sobraram R$ 1,50 de lucro (lucro ÷ gastos).')
  })

  it('ROI negativo: a frase diz prejuízo', () => {
    const loss = byId(buildFinancialCards({ current: finance({ roiCentsPerReal: -50 }), previous: finance(), previousMonth: '2026-10' }))

    expect(plain(loss.roi.value)).toBe('−R$ 0,50')
    expect(plain(loss.roi.phrase)).toBe('Para cada R$ 1 gasto no mês, o resultado foi de −R$ 0,50 (prejuízo).')
  })

  it('ROI sem gastos: "—" e o motivo', () => {
    const none = byId(buildFinancialCards({ current: finance({ expenseCents: 0, roiCentsPerReal: null }), previous: finance(), previousMonth: '2026-10' }))

    expect(none.roi.value).toBeNull()
    expect(none.roi.phrase).toBe('Sem gastos lançados no mês.')
  })

  it('o ROI do mês anterior sem base vira "—"', () => {
    const none = byId(buildFinancialCards({ current: finance(), previous: finance({ roiCentsPerReal: null }), previousMonth: '2026-10' }))

    expect(none.roi.previous).toBe('Em outubro: —')
  })
})
