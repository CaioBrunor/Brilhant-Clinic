import { errorMessages } from '../content/errors.js'
import { ApiError, apiRequest } from './apiClient.js'

/*
 * Indicadores do mês (docs/painel-administrativo.md, 6.2 e 8.5/8.6). São DUAS rotas, de propósito:
 * `/indicators` (sem dinheiro; proprietária e recepção) e `/finance/indicators` (só a proprietária).
 * Só este módulo as chama, e o painel só chama a segunda para quem tem `finance.view`. Cada
 * resposta sai de um mapeador explícito: um campo a mais (de dinheiro, por exemplo, na rota sem
 * dinheiro) nunca chega à tela.
 */
function unexpectedResponse() {
  return new ApiError({ status: 200, code: 'UNEXPECTED_ERROR', message: errorMessages.unexpected })
}

const isObject = (value) => value !== null && typeof value === 'object'
const isCount = (value) => Number.isInteger(value) && value >= 0
const isInteger = Number.isInteger
const isIntegerOrNull = (value) => value === null || Number.isInteger(value)

// Confere cada número do grupo e devolve só as chaves listadas.
function pick(source, checks) {
  if (!isObject(source)) {
    throw unexpectedResponse()
  }

  return Object.fromEntries(
    Object.entries(checks).map(([key, check]) => {
      if (!check(source[key])) {
        throw unexpectedResponse()
      }

      return [key, source[key]]
    }),
  )
}

function readOperational(data) {
  const attendances = pick(data?.attendances, { total: isCount })
  const absenteeism = pick(data?.absenteeism, { noShow: isCount, expected: isCount, percent: isIntegerOrNull, withoutOutcome: isCount })
  const stock = pick(data?.stockTurnover, { restocks: isCount })

  if (!Array.isArray(data.attendances.byProfessional) || !Array.isArray(data.stockTurnover.byItem)) {
    throw unexpectedResponse()
  }

  return {
    attendances: {
      ...attendances,
      byProfessional: data.attendances.byProfessional.map((row) => pick(row, { professionalId: Boolean, name: Boolean, count: isCount })),
    },
    absenteeism,
    cancellations: pick(data.cancellations, { byPatient: isCount, byClinic: isCount }),
    stockTurnover: {
      ...stock,
      byItem: data.stockTurnover.byItem.map((row) => pick(row, { itemId: Boolean, name: Boolean, restocks: isCount })),
    },
    nps: pick(data.nps, { responses: isCount, score: isIntegerOrNull, promoters: isIntegerOrNull, detractors: isIntegerOrNull }),
    returnRate: pick(data.returnRate, { attendedPatients: isCount, returningPatients: isCount, percent: isIntegerOrNull }),
  }
}

function readFinance(data) {
  return pick(data, {
    revenueCents: isInteger,
    missingIncomeCount: isCount,
    expenseCents: isInteger,
    fixedExpenseCents: isInteger,
    variableExpenseCents: isInteger,
    profitCents: isInteger,
    roiCentsPerReal: isIntegerOrNull,
    marketingCents: isInteger,
    newPatients: isCount,
    cacCents: isIntegerOrNull,
  })
}

function readMonthly(data, read) {
  if (!isObject(data) || !data.month || !data.previousMonth) {
    throw unexpectedResponse()
  }

  return { month: data.month, previousMonth: data.previousMonth, current: read(data.current), previous: read(data.previous) }
}

/** Indicadores sem dinheiro: operacionais e os comerciais que não são financeiros. Os dois perfis. */
export async function fetchIndicators({ month }, signal) {
  return readMonthly(await apiRequest(`/api/admin/indicators?month=${encodeURIComponent(month)}`, { signal }), readOperational)
}

/** Indicadores financeiros (receita, gastos, lucro, ROI, CAC), em centavos. SÓ a proprietária. */
export async function fetchFinanceIndicators({ month }, signal) {
  return readMonthly(await apiRequest(`/api/admin/finance/indicators?month=${encodeURIComponent(month)}`, { signal }), readFinance)
}
