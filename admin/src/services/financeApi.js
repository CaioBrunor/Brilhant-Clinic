import { errorMessages } from '../content/errors.js'
import { financeContent } from '../content/finance.js'
import { ApiError, apiRequest } from './apiClient.js'
import { readAppointment } from './appointmentsApi.js'

/*
 * Financeiro (docs/painel-administrativo.md, 6.1 e 8.5). É o ÚNICO lugar do painel que fala com
 * /api/admin/finance/*: dinheiro só entra por aqui, nunca pela agenda. Só a proprietária tem
 * `finance.view` e `finance.manage`; a recepção nunca chama estas funções (as telas que as usam
 * só existem para quem tem a permissão, e a API recusa o resto). Cada resposta sai de um
 * mapeador explícito, e todo valor é um inteiro em centavos.
 */
const BASE = '/api/admin/finance'
const KINDS = ['INCOME', 'EXPENSE']

function unexpectedResponse() {
  return new ApiError({ status: 200, code: 'UNEXPECTED_ERROR', message: errorMessages.unexpected })
}

const isText = (value) => typeof value === 'string' && value.length > 0
const isObject = (value) => value !== null && typeof value === 'object'

function readEntry(data) {
  if (
    !isObject(data) ||
    !isText(data.id) ||
    !KINDS.includes(data.kind) ||
    !Number.isInteger(data.amountCents) ||
    !isText(data.occurredOn)
  ) {
    throw unexpectedResponse()
  }

  const linked = data.appointment

  return {
    id: data.id,
    kind: data.kind,
    amountCents: data.amountCents,
    occurredOn: data.occurredOn,
    category: typeof data.category === 'string' ? data.category : null,
    description: typeof data.description === 'string' ? data.description : null,
    marketing: data.marketing === true,
    appointment: isObject(linked)
      ? {
          id: linked.id,
          startsAt: linked.startsAt,
          serviceName: linked.serviceName,
          patientName: isText(linked.patientName) ? linked.patientName : financeContent.entries.unnamedPatient,
        }
      : null,
  }
}

function readList(list, read) {
  if (!Array.isArray(list)) {
    throw unexpectedResponse()
  }

  return list.map(read)
}

const query = (params) => {
  const text = new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString()

  return text ? `?${text}` : ''
}

/** Lançamentos do mês (50 por página), do tipo pedido (ou todos) e a partir do cursor. */
export async function fetchEntries({ month, kind, cursor }, signal) {
  const data = await apiRequest(`${BASE}/entries${query({ month, kind, cursor })}`, { signal })

  return {
    entries: readList(data?.entries, readEntry),
    nextCursor: isText(data.nextCursor) ? data.nextCursor : null,
  }
}

/** Categorias já usadas, para as sugestões do campo. */
export async function fetchCategories(signal) {
  const data = await apiRequest(`${BASE}/categories`, { signal })

  return readList(data?.categories, (category) => {
    if (!isText(category)) {
      throw unexpectedResponse()
    }

    return category
  })
}

export async function createEntry(body) {
  const data = await apiRequest(`${BASE}/entries`, { method: 'POST', body })

  return readEntry(data?.entry)
}

/** Corrige um lançamento manual (só o que mudou). Ganho de consulta: 409, o valor se corrige na consulta. */
export async function updateEntry(id, changes) {
  const data = await apiRequest(`${BASE}/entries/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes })

  return readEntry(data?.entry)
}

export function deleteEntry(id) {
  return apiRequest(`${BASE}/entries/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

/** Consultas realizadas do mês que ainda não têm valor informado (50 por página, as mais antigas primeiro). */
export async function fetchMissingIncome({ month, cursor }, signal) {
  const data = await apiRequest(`${BASE}/appointments/missing-income${query({ month, cursor })}`, { signal })

  return {
    appointments: readList(data?.appointments, readAppointment),
    nextCursor: isText(data.nextCursor) ? data.nextCursor : null,
  }
}

/**
 * O valor da consulta: o lançamento já feito (ou null) e a sugestão, que é o preço do
 * procedimento. Sem preço cadastrado, a sugestão é null e o campo fica vazio.
 */
export async function fetchIncome(appointmentId, signal) {
  const data = await apiRequest(`${BASE}/appointments/${encodeURIComponent(appointmentId)}/income`, { signal })
  const suggestion = data?.suggestedAmountCents

  if (!(suggestion === null || Number.isInteger(suggestion))) {
    throw unexpectedResponse()
  }

  return { entry: data.entry ? readEntry(data.entry) : null, suggestedAmountCents: suggestion }
}

/**
 * Informa o valor recebido (0 vale: "sem cobrança"). Numa consulta confirmada que já terminou, o
 * servidor conclui a consulta e grava o ganho numa transação só; numa já realizada, cria ou corrige
 * o ganho. Devolve a consulta e o lançamento.
 */
export async function saveIncome(appointmentId, { amountCents, occurredOn }) {
  const data = await apiRequest(`${BASE}/appointments/${encodeURIComponent(appointmentId)}/income`, {
    method: 'PUT',
    body: occurredOn ? { amountCents, occurredOn } : { amountCents },
  })

  return { appointment: readAppointment(data?.appointment), entry: readEntry(data?.entry) }
}

const isCents = (value) => Number.isInteger(value)
const isCount = (value) => Number.isInteger(value) && value >= 0

function readDashboard(data) {
  const { totals, daily, revenueByService, otherRevenue, expenseByCategory, months } = data ?? {}
  const valid =
    isText(data?.month) &&
    isText(data.throughDate) &&
    isObject(totals) &&
    [totals.revenueCents, totals.expenseCents, totals.profitCents].every(isCents) &&
    isObject(otherRevenue) &&
    isCents(otherRevenue.revenueCents) &&
    isCount(otherRevenue.count) &&
    Array.isArray(months) &&
    months.length >= 2 &&
    isCount(data.missingIncomeCount)

  if (!valid) {
    throw unexpectedResponse()
  }

  return {
    month: data.month,
    throughDate: data.throughDate,
    totals: {
      revenueCents: totals.revenueCents,
      expenseCents: totals.expenseCents,
      profitCents: totals.profitCents,
    },
    daily: readList(daily, (day) => {
      if (!isObject(day) || !isText(day.date) || !isCents(day.revenueCents) || !isCents(day.expenseCents)) {
        throw unexpectedResponse()
      }

      return { date: day.date, revenueCents: day.revenueCents, expenseCents: day.expenseCents }
    }),
    revenueByService: readList(revenueByService, (row) => {
      if (!isObject(row) || !isText(row.serviceId) || !isText(row.name) || !isCents(row.revenueCents) || !isCount(row.count)) {
        throw unexpectedResponse()
      }

      return { serviceId: row.serviceId, name: row.name, revenueCents: row.revenueCents, count: row.count }
    }),
    otherRevenue: { revenueCents: otherRevenue.revenueCents, count: otherRevenue.count },
    expenseByCategory: readList(expenseByCategory, (row) => {
      if (!isObject(row) || !isCents(row.expenseCents) || !isCount(row.count)) {
        throw unexpectedResponse()
      }

      return {
        category: isText(row.category) ? row.category : null,
        marketing: row.marketing === true,
        expenseCents: row.expenseCents,
        count: row.count,
      }
    }),
    months: months.map((item) => {
      if (!isObject(item) || !isText(item.month) || ![item.revenueCents, item.expenseCents, item.profitCents].every(isCents)) {
        throw unexpectedResponse()
      }

      return {
        month: item.month,
        revenueCents: item.revenueCents,
        expenseCents: item.expenseCents,
        profitCents: item.profitCents,
      }
    }),
    missingIncomeCount: data.missingIncomeCount,
  }
}

/**
 * Vendas do mês (docs/design-painel-administrativo.md, seção 14): os totais, o dia a dia até hoje, a receita
 * por procedimento, os gastos por categoria e os seis últimos meses, numa chamada só.
 */
export async function fetchFinanceDashboard({ month }, signal) {
  return readDashboard(await apiRequest(`${BASE}/dashboard${query({ month })}`, { signal }))
}
