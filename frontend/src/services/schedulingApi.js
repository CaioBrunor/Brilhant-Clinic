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

// Região do pedido guardado: só chave e nome. O preço não volta depois do pedido.
const isStoredRegion = (item) => isObject(item) && isText(item.key) && isText(item.label)

// Região ligada a um procedimento: o preço é público, e nulo enquanto a clínica não informar.
const isCatalogRegion = (item) =>
  isStoredRegion(item) &&
  (item.priceCents === null || (Number.isInteger(item.priceCents) && item.priceCents > 0))

const isOptionalList = (value, isValidItem) =>
  value === undefined || (Array.isArray(value) && value.every(isValidItem))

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
      typeof value.canCancel === 'boolean' &&
      isOptionalList(value.faceRegions, isStoredRegion) &&
      (value.faceRegionsDeferred === undefined || typeof value.faceRegionsDeferred === 'boolean'),
  )

  // Pedidos antigos e procedimentos sem rosto vêm sem regiões: sempre uma lista e um booleano.
  return {
    ...value,
    faceRegions: value.faceRegions ?? [],
    faceRegionsDeferred: value.faceRegionsDeferred ?? false,
  }
}

const isService = (item) =>
  isObject(item) &&
  isText(item.id) &&
  isText(item.slug) &&
  isText(item.name) &&
  isText(item.category) &&
  Number.isInteger(item.durationMinutes) &&
  item.durationMinutes > 0 &&
  (item.priceCents === null || (Number.isInteger(item.priceCents) && item.priceCents >= 0)) &&
  isOptionalList(item.faceRegions, isCatalogRegion)

const isProfessional = (item) => isObject(item) && isText(item.id) && isText(item.name)

const isDay = (item) => isObject(item) && isText(item.date) && typeof item.available === 'boolean'

const isSlot = (item) =>
  isObject(item) &&
  isText(item.startsAt) &&
  isText(item.time) &&
  isText(item.professionalId) &&
  typeof item.available === 'boolean'

/**
 * Procedimentos ativos: [{ id, slug, name, category, durationMinutes, priceCents, faceRegions }].
 * `priceCents` é nulo enquanto a clínica não informar o valor. `faceRegions` são as regiões do
 * rosto ligadas ao procedimento, `[{ key, label, priceCents }]` (`[]` = sem rosto no agendamento).
 */
export async function fetchServices(signal) {
  const services = readList(await apiRequest('/api/services', { signal }), 'services', isService)
  return services.map((service) => ({ ...service, faceRegions: service.faceRegions ?? [] }))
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

/**
 * Pede o agendamento. Em procedimento com regiões, vai `faceRegions` (chaves, sem preço: o
 * servidor copia o preço dele) ou `faceRegionsDeferred: true`, nunca os dois. `displayedTotalCents`
 * é o total que a tela mostrou (nulo quando nenhuma região escolhida tem preço), só para o
 * servidor conferir: se o preço mudou, ele responde 409 `FACE_REGIONS_CHANGED` e nada é registrado.
 */
export async function createAppointment({
  serviceId,
  professionalId,
  startsAt,
  faceRegions,
  faceRegionsDeferred,
  displayedTotalCents,
}) {
  const data = await apiRequest('/api/appointments', {
    method: 'POST',
    body: {
      serviceId,
      professionalId,
      startsAt,
      // O servidor exige o total junto com as regiões (nulo quando nenhuma tem preço) e o recusa
      // sem elas.
      ...(faceRegions && { faceRegions, displayedTotalCents: displayedTotalCents ?? null }),
      ...(faceRegionsDeferred && { faceRegionsDeferred: true }),
    },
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
  const appointments = readList(data, 'appointments', isObject).map(readAppointment)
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
