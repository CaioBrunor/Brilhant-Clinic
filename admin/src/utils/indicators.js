import { indicatorsContent } from '../content/indicators.js'
import { formatMonthName } from './clinicDate.js'
import { formatMoney } from './money.js'

/*
 * Os cartões dos Indicadores (docs/painel-administrativo.md, 6.2). Estas funções puras recebem os
 * números que a API calculou e devolvem o que a tela mostra: `value` (o número grande; `null` =
 * sem base, a tela escreve "—"), `phrase` (a frase curta), `note` (aviso, com ícone de atenção),
 * `detail` (complemento neutro, sem ícone), `list` (linhas opcionais), `breakdown` (duas linhas com marca de
 * forma diferente, só no cartão de Gastos: fixos e variáveis) e `previous` ("Em outubro:
 * 38"). Nada é recalculado aqui: o painel só traduz.
 */
const content = indicatorsContent.cards
const MINUS = '−'
// A nota do NPS só vale com 5 respostas ou mais (D15); abaixo disso a API manda null e a tela também não a mostra.
const NPS_MIN_RESPONSES = 5

const signed = (value) => (value < 0 ? `${MINUS}${-value}` : String(value))
const percent = (value) => (value === null ? null : `${value}%`)

// Monta o cartão e a linha "Em <mês anterior>: <valor>" (ou "—" quando o mês anterior não tem base).
function card({ id, title, value, phrase, note, detail, list, breakdown, previousValue, previousMonth }) {
  const result = {
    id,
    title,
    value,
    phrase,
    previous: indicatorsContent.previous(formatMonthName(previousMonth), previousValue ?? '—'),
  }

  if (note) {
    result.note = note
  }

  if (detail) {
    result.detail = detail
  }

  if (list && list.length > 0) {
    result.list = list
  }

  if (breakdown) {
    result.breakdown = breakdown
  }

  return result
}

/** Operacionais: atendimentos, faltas, cancelamentos e giro de estoque (proprietária e recepção). */
export function buildOperationalCards({ current, previous, previousMonth }) {
  const absent = current.absenteeism
  const pastAbsent = previous.absenteeism
  const cancelled = (data) => String(data.cancellations.byPatient + data.cancellations.byClinic)

  return [
    card({
      id: 'attendances',
      title: content.attendances.title,
      value: String(current.attendances.total),
      phrase: content.attendances.phrase,
      list: current.attendances.byProfessional.map(({ name, count }) => ({ label: name, value: String(count) })),
      previousValue: String(previous.attendances.total),
      previousMonth,
    }),
    card({
      id: 'absenteeism',
      title: content.absenteeism.title,
      value: percent(absent.percent),
      phrase: absent.percent === null ? content.absenteeism.none : content.absenteeism.phrase(absent.noShow, absent.expected),
      note: absent.withoutOutcome > 0 ? content.absenteeism.withoutOutcome(absent.withoutOutcome) : undefined,
      previousValue: percent(pastAbsent.percent),
      previousMonth,
    }),
    card({
      id: 'cancellations',
      title: content.cancellations.title,
      value: cancelled(current),
      phrase: content.cancellations.phrase(current.cancellations.byPatient, current.cancellations.byClinic),
      previousValue: cancelled(previous),
      previousMonth,
    }),
    card({
      id: 'stockTurnover',
      title: content.stockTurnover.title,
      value: String(current.stockTurnover.restocks),
      phrase: content.stockTurnover.phrase,
      list: current.stockTurnover.byItem
        .filter(({ restocks }) => restocks > 0)
        .map(({ name, restocks }) => ({ label: name, value: content.stockTurnover.times(restocks) })),
      previousValue: String(previous.stockTurnover.restocks),
      previousMonth,
    }),
  ]
}

// A nota do NPS: só de mês encerrado e com 5 respostas ou mais. Nunca a do mês aberto (a diferença
// entre duas consultas à tela revelaria a nota de um paciente), mesmo que a API a mande.
function npsScore(nps, closed) {
  return closed && nps.responses >= NPS_MIN_RESPONSES && nps.score !== null ? signed(nps.score) : null
}

function npsPhrase(nps, closed) {
  if (!closed) {
    return content.nps.open(nps.responses)
  }

  if (npsScore(nps, closed) === null) {
    return content.nps.few(nps.responses)
  }

  return content.nps.phrase(nps.responses, nps.promoters, nps.detractors)
}

const cacValue = ({ cacCents }) => (cacCents === null ? null : formatMoney(cacCents))

function cacPhrase({ newPatients, marketingCents, cacCents }) {
  if (cacCents === null || newPatients === 0) {
    return content.cac.noNewPatients
  }

  return marketingCents === 0 ? content.cac.noMarketing : content.cac.phrase(formatMoney(marketingCents), newPatients)
}

/**
 * Comerciais: recomendação (NPS) e retorno, para os dois perfis; e, só quando `finance` vem (a
 * proprietária), o custo por paciente novo (CAC). `closed`: o mês já terminou. Para a recepção o
 * CAC nem é montado: nenhum número em reais chega a este grupo.
 */
export function buildCommercialCards({ current, previous, previousMonth, closed, finance }) {
  const { nps, returnRate } = current
  const pastNps = previous.nps
  const newPatients = returnRate.attendedPatients - returnRate.returningPatients

  const cards = [
    card({
      id: 'nps',
      title: content.nps.title,
      value: npsScore(nps, closed),
      phrase: npsPhrase(nps, closed),
      // O mês anterior de quem consulta o mês corrente já terminou; o NPS dele vale com 5 respostas ou mais.
      previousValue: npsScore(pastNps, true),
      previousMonth,
    }),
    card({
      id: 'returnRate',
      title: content.returnRate.title,
      value: percent(returnRate.percent),
      phrase:
        returnRate.percent === null
          ? content.returnRate.none
          : content.returnRate.phrase(returnRate.returningPatients, returnRate.attendedPatients),
      detail: returnRate.percent === null ? undefined : content.returnRate.newPatients(newPatients),
      previousValue: percent(previous.returnRate.percent),
      previousMonth,
    }),
  ]

  if (finance) {
    cards.push(
      card({
        id: 'cac',
        title: content.cac.title,
        value: cacValue(finance.current),
        phrase: cacPhrase(finance.current),
        previousValue: cacValue(finance.previous),
        previousMonth,
      }),
    )
  }

  return cards
}

/** Financeiros (só da proprietária): receita, gastos, lucro e retorno sobre os gastos (ROI). */
export function buildFinancialCards({ current, previous, previousMonth }) {
  const roiValue = ({ roiCentsPerReal }) => (roiCentsPerReal === null ? null : formatMoney(roiCentsPerReal))
  const loss = current.profitCents < 0
  const roiLoss = current.roiCentsPerReal !== null && current.roiCentsPerReal < 0

  let roiPhrase = content.roi.none

  if (current.roiCentsPerReal !== null) {
    roiPhrase = roiLoss ? content.roi.loss(roiValue(current)) : content.roi.phrase(roiValue(current))
  }

  return [
    card({
      id: 'revenue',
      title: content.revenue.title,
      value: formatMoney(current.revenueCents),
      phrase: content.revenue.phrase,
      note: current.missingIncomeCount > 0 ? content.revenue.missing(current.missingIncomeCount) : undefined,
      previousValue: formatMoney(previous.revenueCents),
      previousMonth,
    }),
    card({
      id: 'expenses',
      title: content.expenses.title,
      value: formatMoney(current.expenseCents),
      phrase: current.expenseCents === 0 ? content.expenses.none : content.expenses.phrase,
      breakdown: [
        { id: 'fixed', label: content.expenses.fixed, value: formatMoney(current.fixedExpenseCents), marker: 'solid' },
        { id: 'variable', label: content.expenses.variable, value: formatMoney(current.variableExpenseCents), marker: 'hatched' },
      ],
      previousValue: formatMoney(previous.expenseCents),
      previousMonth,
    }),
    card({
      id: 'profit',
      title: content.profit.title,
      value: formatMoney(current.profitCents),
      phrase: loss ? content.profit.loss : content.profit.phrase,
      previousValue: formatMoney(previous.profitCents),
      previousMonth,
    }),
    card({
      id: 'roi',
      title: content.roi.title,
      value: roiValue(current),
      phrase: roiPhrase,
      previousValue: roiValue(previous),
      previousMonth,
    }),
  ]
}
