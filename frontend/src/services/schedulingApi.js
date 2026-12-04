import { errorMessages } from '../content/errors.js'
import { ApiError, apiRequest } from './apiClient.js'

/*
 * Chamadas da agenda (contrato da fase 3). Uma resposta 200 sem o formato esperado, como o
 * index.html servido no lugar da API, é erro inesperado: nunca vira lista vazia nem horário.
 */
function unexpectedResponse() {
  return new ApiError({ status: 200, code: 'UNEXPECTED_ERROR', message: errorMessages.unexpected })
}

const isObject = (value) => typeof value === 'object' && value !== null
const isText = (value) => typeof value === 'string' && value !== ''

function ensure(condition) {
  if (!condition) {
    throw unexpectedResponse()
  }
}

function readList(data, key, isValidItem) {
  const list = data?.[key]
  ensure(Array.isArray(list) && list.every(isValidItem))
  return list
}

function readAppointment(value) {
  ensure(
    isObject(value) &&
      isText(value.id) &&
      isText(value.status) &&
      isText(value.startsAt) &&
      isText(value.endsAt) &&
      isObject(value.service) &&
      isText(value.service.name) &&
      isObject(value.professional) &&
      isText(value.professional.name) &&
      typeof value.canCancel === 'boolean',
  )
  return value
}

const isService = (item) =>
  isObject(item) &&
  isText(item.id) &&
  isText(item.slug) &&
  isText(item.name) &&
  isText(item.category) &&
  Number.isInteger(item.durationMinutes) &&
  item.durationMinutes > 0 &&
  (item.priceCents === null || (Number.isInteger(item.priceCents) && item.priceCents >= 0))

const isProfessional = (item) => isObject(item) && isText(item.id) && isText(item.name)

const isDay = (item) => isObject(item) && isText(item.date) && typeof item.available === 'boolean'

const isSlot = (item) =>
  isObject(item) &&
  isText(item.startsAt) &&
  isText(item.time) &&
  isText(item.professionalId) &&
  typeof item.available === 'boolean'

/**
 * Procedimentos ativos: [{ id, slug, name, category, durationMinutes, priceCents }].
 * `priceCents` é nulo enquanto a clínica não informar o valor.
 */
export async function fetchServices(signal) {
  return readList(await apiRequest('/api/services', { signal }), 'services', isService)
}

export async function fetchProfessionals(signal) {
  return readList(
    await apiRequest('/api/professionals', { signal }),
    'professionals',
    isProfessional,
  )
}

/** Dias do intervalo com a indicação de haver horário livre: [{ date, available }]. */
export async function fetchAvailabilityDays({ from, to, serviceId }, signal) {
  const query = new URLSearchParams({ from, to })

  if (serviceId) {
    query.set('serviceId', serviceId)
  }

  const data = await apiRequest(`/api/availability/days?${query}`, { signal })
  return readList(data, 'days', isDay)
}

/** Horários do dia para o procedimento: [{ startsAt, time, professionalId, available }]. */
export async function fetchAvailability({ date, serviceId }, signal) {
  const query = new URLSearchParams({ date, serviceId })
  const data = await apiRequest(`/api/availability?${query}`, { signal })
  return readList(data, 'slots', isSlot)
}

export async function createAppointment({ serviceId, professionalId, startsAt }) {
  const data = await apiRequest('/api/appointments', {
    method: 'POST',
    body: { serviceId, professionalId, startsAt },
  })
  return readAppointment(data?.appointment)
}

/** `scope`: 'upcoming' ou 'history'. No histórico, `cursor` pede a página seguinte. */
export async function fetchAppointments({ scope, cursor }, signal) {
  const query = new URLSearchParams({ scope })

  if (cursor) {
    query.set('cursor', cursor)
  }

  const data = await apiRequest(`/api/appointments?${query}`, { signal })
  const appointments = readList(data, 'appointments', (item) => {
    readAppointment(item)
    return true
  })
  const nextCursor = data.nextCursor ?? null
  ensure(nextCursor === null || isText(nextCursor))

  return { appointments, nextCursor }
}

export async function cancelAppointment(id) {
  const data = await apiRequest(`/api/appointments/${encodeURIComponent(id)}/cancel`, {
    method: 'POST',
  })
  return readAppointment(data?.appointment)
}

/**
 * A consulta realizada, dos últimos 30 dias, que ainda espera a nota do paciente:
 * { id, startsAt, service: { name } }, ou null quando não há nenhuma. Só esses campos chegam à tela.
 */
export async function fetchPendingRating(signal) {
  const data = await apiRequest('/api/ratings/pending', { signal })
  const appointment = data?.appointment

  if (appointment === null) {
    return null
  }

  ensure(
    isObject(appointment) &&
      isText(appointment.id) &&
      isText(appointment.startsAt) &&
      isObject(appointment.service) &&
      isText(appointment.service.name),
  )

  return {
    id: appointment.id,
    startsAt: appointment.startsAt,
    service: { name: appointment.service.name },
  }
}

/** Envia a nota (inteiro de 0 a 10) de uma consulta. Uma só por consulta; sem texto livre. */
export async function sendRating(appointmentId, score) {
  const data = await apiRequest(`/api/appointments/${encodeURIComponent(appointmentId)}/rating`, {
    method: 'POST',
    body: { score },
  })
  const rating = data?.rating

  ensure(isObject(rating) && Number.isInteger(rating.score) && isText(rating.createdAt))

  return { score: rating.score, createdAt: rating.createdAt }
}
