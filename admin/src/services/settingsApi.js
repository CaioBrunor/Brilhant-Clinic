import { errorMessages } from '../content/errors.js'
import { ApiError, apiRequest } from './apiClient.js'
import { readAppointment } from './appointmentsApi.js'

/*
 * Configurações (docs/painel-administrativo.md, 8.8), só da proprietária (`settings.manage`): duração,
 * preço e "ativo" dos procedimentos, e o horário de atendimento da semana. O preço cadastrado aparece
 * no site do paciente; `priceCents` nulo = "a confirmar com a clínica". Este é o único módulo do
 * painel que lê `priceCents` fora do Financeiro, e só para a proprietária. Cada resposta sai de um
 * mapeador explícito.
 */
const BASE = '/api/admin/settings'
const TIME = /^\d{2}:\d{2}$/

function unexpectedResponse() {
  return new ApiError({ status: 200, code: 'UNEXPECTED_ERROR', message: errorMessages.unexpected })
}

const isText = (value) => typeof value === 'string' && value.length > 0
const isObject = (value) => value !== null && typeof value === 'object'

function readService(data) {
  if (
    !isObject(data) ||
    !isText(data.id) ||
    !isText(data.name) ||
    !Number.isInteger(data.durationMinutes) ||
    !(data.priceCents === null || Number.isInteger(data.priceCents)) ||
    typeof data.active !== 'boolean'
  ) {
    throw unexpectedResponse()
  }

  return {
    id: data.id,
    name: data.name,
    category: typeof data.category === 'string' ? data.category : '',
    durationMinutes: data.durationMinutes,
    priceCents: data.priceCents,
    active: data.active,
  }
}

function readPeriod(data) {
  if (!isObject(data) || !Number.isInteger(data.weekday) || data.weekday < 0 || data.weekday > 6 || !TIME.test(data.start) || !TIME.test(data.end)) {
    throw unexpectedResponse()
  }

  return { weekday: data.weekday, start: data.start, end: data.end }
}

function readPeriods(list) {
  if (!Array.isArray(list)) {
    throw unexpectedResponse()
  }

  return list.map(readPeriod)
}

/** Procedimentos com duração, preço (ou nulo) e ativo. */
export async function fetchServiceSettings(signal) {
  const data = await apiRequest(`${BASE}/services`, { signal })

  if (!Array.isArray(data?.services)) {
    throw unexpectedResponse()
  }

  return data.services.map(readService)
}

/** Muda só o que veio em `changes` (`durationMinutes`, `priceCents` ou `active`). */
export async function updateService(id, changes) {
  const data = await apiRequest(`${BASE}/services/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes })

  return readService(data?.service)
}

/** O horário de atendimento da semana da profissional. */
export async function fetchWorkingHours(professionalId, signal) {
  const data = await apiRequest(`${BASE}/working-hours?professionalId=${encodeURIComponent(professionalId)}`, { signal })

  return readPeriods(data?.periods)
}

/**
 * Troca a semana inteira. Devolve os períodos como ficaram e as consultas já marcadas que caem fora
 * do horário novo (elas não são mudadas nem canceladas: a proprietária decide).
 */
export async function saveWorkingHours(professionalId, periods) {
  const data = await apiRequest(`${BASE}/working-hours`, { method: 'PUT', body: { professionalId, periods } })

  if (!Array.isArray(data?.appointmentsOutsideHours)) {
    throw unexpectedResponse()
  }

  return { periods: readPeriods(data.periods), appointmentsOutsideHours: data.appointmentsOutsideHours.map(readAppointment) }
}
