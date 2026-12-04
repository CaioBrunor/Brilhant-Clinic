import { errorMessages } from '../content/errors.js'
import { ApiError, apiRequest } from './apiClient.js'

/*
 * Estoque mínimo (docs/painel-administrativo.md, 6.4 e 8.6): só nomes, "Acabou" e "Reposto". Nenhum
 * valor, quantidade, lote ou validade. Cada resposta sai de um mapeador explícito: um campo a mais
 * (de dinheiro, por exemplo) nunca chega à tela.
 */
const BASE = '/api/admin/stock'
const STATUSES = ['OUT', 'IN_STOCK', 'NO_RECORD']
const EVENT_KINDS = ['RAN_OUT', 'RESTOCKED']

function unexpectedResponse() {
  return new ApiError({ status: 200, code: 'UNEXPECTED_ERROR', message: errorMessages.unexpected })
}

const isText = (value) => typeof value === 'string' && value.length > 0
const isObject = (value) => value !== null && typeof value === 'object'

function readEvent(data) {
  if (data === null) {
    return null
  }

  if (!isObject(data) || !isText(data.id) || !EVENT_KINDS.includes(data.kind) || !isText(data.occurredAt)) {
    throw unexpectedResponse()
  }

  return { id: data.id, kind: data.kind, occurredAt: data.occurredAt }
}

function readItem(data) {
  if (!isObject(data) || !isText(data.id) || !isText(data.name) || typeof data.active !== 'boolean' || !STATUSES.includes(data.status)) {
    throw unexpectedResponse()
  }

  return {
    id: data.id,
    name: data.name,
    active: data.active,
    status: data.status,
    lastEvent: readEvent(data.lastEvent ?? null),
  }
}

/** Itens por nome. Os desativados só vêm com `includeInactive`. */
export async function fetchItems({ includeInactive = false }, signal) {
  const data = await apiRequest(`${BASE}/items${includeInactive ? '?includeInactive=true' : ''}`, { signal })

  if (!Array.isArray(data?.items)) {
    throw unexpectedResponse()
  }

  return data.items.map(readItem)
}

export async function createItem({ name }) {
  const data = await apiRequest(`${BASE}/items`, { method: 'POST', body: { name } })

  return readItem(data?.item)
}

/** Renomeia e/ou ativa/desativa (só o que mudou). */
export async function updateItem(id, changes) {
  const data = await apiRequest(`${BASE}/items/${encodeURIComponent(id)}`, { method: 'PATCH', body: changes })

  return readItem(data?.item)
}

/** "Acabou" (`RAN_OUT`) ou "Reposto" (`RESTOCKED`), com a data e a hora do servidor. */
export async function recordEvent(itemId, kind) {
  const data = await apiRequest(`${BASE}/items/${encodeURIComponent(itemId)}/events`, { method: 'POST', body: { kind } })

  return readItem(data?.item)
}

/** Desfaz o último registro do item (engano de toque). Devolve o item como ficou. */
export async function undoEvent(eventId) {
  const data = await apiRequest(`${BASE}/events/${encodeURIComponent(eventId)}`, { method: 'DELETE' })

  return readItem(data?.item)
}
