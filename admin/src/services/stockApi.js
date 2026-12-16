import { UNITS } from '../content/stock.js'
import { errorMessages } from '../content/errors.js'
import { ApiError, apiRequest } from './apiClient.js'

/*
 * Estoque com quantidade (docs/painel-administrativo.md, 18.4). Cada resposta sai de um mapeador explícito:
 * um campo a mais (de paciente ou de dinheiro, por exemplo) nunca chega à tela. O valor unitário
 * (`unitPriceCents`) só vem para quem tem `finance.view`: sem a chave na resposta, o produto fica sem ela. O
 * movimento nunca traz paciente, consulta nem valor.
 */
const BASE = '/api/admin/stock'
const STATUSES = ['OUT', 'IN_STOCK', 'CHECK']
const MOVEMENT_KINDS = ['INITIAL', 'RESTOCK', 'CONSUMPTION', 'CORRECTION']
const REASONS = ['COUNT', 'LOSS', 'DISCARD', 'OTHER']

function unexpectedResponse() {
  return new ApiError({ status: 200, code: 'UNEXPECTED_ERROR', message: errorMessages.unexpected })
}

const isText = (value) => typeof value === 'string' && value.length > 0
const isObject = (value) => value !== null && typeof value === 'object'
const isCount = (value) => Number.isInteger(value) && value >= 0

function readUsage(data) {
  if (!isObject(data) || !isText(data.serviceId) || !isText(data.serviceName) || !Number.isInteger(data.perAppointment) || data.perAppointment < 1) {
    throw unexpectedResponse()
  }

  return { serviceId: data.serviceId, serviceName: data.serviceName, perAppointment: data.perAppointment }
}

function readItem(data) {
  if (
    !isObject(data) ||
    !isText(data.id) ||
    !isText(data.name) ||
    !Object.hasOwn(UNITS, data.unit) ||
    !isCount(data.quantity) ||
    typeof data.quantityKnown !== 'boolean' ||
    typeof data.active !== 'boolean' ||
    typeof data.hasMovements !== 'boolean' ||
    !STATUSES.includes(data.status) ||
    !Array.isArray(data.usage) ||
    !(data.unitPriceCents === undefined || data.unitPriceCents === null || Number.isInteger(data.unitPriceCents))
  ) {
    throw unexpectedResponse()
  }

  const item = {
    id: data.id,
    name: data.name,
    unit: data.unit,
    quantity: data.quantity,
    quantityKnown: data.quantityKnown,
    active: data.active,
    hasMovements: data.hasMovements,
    status: data.status,
    usage: data.usage.map(readUsage),
  }

  // A chave só existe para quem tem `finance.view`: sem ela, o produto também não a tem.
  return data.unitPriceCents === undefined ? item : { ...item, unitPriceCents: data.unitPriceCents }
}

function readMovement(data) {
  if (
    !isObject(data) ||
    !isText(data.id) ||
    !MOVEMENT_KINDS.includes(data.kind) ||
    !Number.isInteger(data.delta) ||
    !Number.isInteger(data.balanceAfter) ||
    !isText(data.occurredAt) ||
    !(data.reason === undefined || data.reason === null || REASONS.includes(data.reason))
  ) {
    throw unexpectedResponse()
  }

  return {
    id: data.id,
    kind: data.kind,
    delta: data.delta,
    balanceAfter: data.balanceAfter,
    shortfall: Number.isInteger(data.shortfall) && data.shortfall > 0 ? data.shortfall : null,
    occurredAt: data.occurredAt,
    serviceName: isText(data.serviceName) ? data.serviceName : null,
    reason: data.reason ?? null,
  }
}

/**
 * Os produtos que acabaram com a consulta (`stockAlerts` da resposta de concluir): `{ itemId, name, unit,
 * quantity, shortfall }`. A chave pode faltar (nada acabou, ou a chamada só corrigiu o valor): vira lista vazia.
 * O alerta chega DEPOIS de a consulta já ter sido concluída: uma linha fora do formato é descartada, em vez de
 * derrubar a ação que deu certo.
 */
export function readStockAlerts(list) {
  if (!Array.isArray(list)) {
    return []
  }

  return list
    .filter(
      (alert) =>
        isObject(alert) &&
        isText(alert.itemId) &&
        isText(alert.name) &&
        Object.hasOwn(UNITS, alert.unit) &&
        isCount(alert.quantity) &&
        isCount(alert.shortfall),
    )
    .map((alert) => ({ itemId: alert.itemId, name: alert.name, unit: alert.unit, quantity: alert.quantity, shortfall: alert.shortfall }))
}

const itemPath = (id) => `${BASE}/items/${encodeURIComponent(id)}`

/** Produtos por nome. Os removidos só vêm com `includeInactive`. */
export async function fetchItems({ includeInactive = false }, signal) {
  const data = await apiRequest(`${BASE}/items${includeInactive ? '?includeInactive=true' : ''}`, { signal })

  if (!Array.isArray(data?.items)) {
    throw unexpectedResponse()
  }

  return data.items.map(readItem)
}

/** Adiciona um produto: `{ name, unit, quantity, unitPriceCents?, usage }`. Grava o movimento inicial. */
export async function createItem(body) {
  const data = await apiRequest(`${BASE}/items`, { method: 'POST', body })

  return readItem(data?.item)
}

/** Edita (nome, unidade, valor, usos) ou restaura um produto removido (`{ active: true }`). A quantidade não se edita aqui. */
export async function updateItem(id, changes) {
  const data = await apiRequest(itemPath(id), { method: 'PATCH', body: changes })

  return readItem(data?.item)
}

/**
 * Remove o produto. Sem movimento (o inicial não conta), o servidor o apaga (`{ outcome: 'DELETED', id }`);
 * com movimento, o guarda como removido (`{ outcome: 'ARCHIVED', item }`) e o histórico continua.
 */
export async function removeItem(id) {
  const data = await apiRequest(itemPath(id), { method: 'DELETE' })

  if (data?.outcome === 'DELETED' && isText(data.id)) {
    return { outcome: 'DELETED', id: data.id }
  }

  if (data?.outcome === 'ARCHIVED') {
    return { outcome: 'ARCHIVED', item: readItem(data.item) }
  }

  throw unexpectedResponse()
}

/** Repõe: a quantidade que chegou soma à atual; `unitPriceCents` (só quem tem `finance.manage`) vira o novo valor unitário. */
export async function restockItem(id, body) {
  const data = await apiRequest(`${itemPath(id)}/restocks`, { method: 'POST', body })

  return readItem(data?.item)
}

/**
 * Corrige a quantidade para a certa agora, com o motivo. `expectedQuantity` é a que a pessoa viu: se mudou
 * desde então (outra reposição, um consumo), a API responde 409 `STOCK_QUANTITY_CHANGED`.
 */
export async function correctItem(id, body) {
  const data = await apiRequest(`${itemPath(id)}/corrections`, { method: 'POST', body })

  return readItem(data?.item)
}

/** Os 30 movimentos mais recentes do produto, mais novos primeiro. Nunca paciente, consulta nem valor. */
export async function fetchMovements(id, signal) {
  const data = await apiRequest(`${itemPath(id)}/movements`, { signal })

  if (!Array.isArray(data?.movements)) {
    throw unexpectedResponse()
  }

  return data.movements.map(readMovement)
}
