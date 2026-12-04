import { errorMessages } from '../content/errors.js'
import { ApiError, apiRequest } from './apiClient.js'

/*
 * Auditoria (docs/painel-administrativo.md, 8.8), só da proprietária (`audit.view`): as ações da
 * equipe e do sistema, por período, 50 por página. O servidor grava só o fato e códigos curtos,
 * nunca nome de paciente, motivo, valor ou senha. `actor.role` (OWNER ou RECEPTION) deixa a tela dizer "a recepção apagou um bloqueio da proprietária". Cada resposta sai de um mapeador explícito, e os
 * detalhes só levam valores simples; quem mostra (utils/audit.js) só lê as chaves que conhece.
 */
function unexpectedResponse() {
  return new ApiError({ status: 200, code: 'UNEXPECTED_ERROR', message: errorMessages.unexpected })
}

const isText = (value) => typeof value === 'string' && value.length > 0
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)
const ROLES = ['OWNER', 'RECEPTION']
const isSimple = (value) => ['boolean', 'number', 'string'].includes(typeof value)

function readDetails(details) {
  if (details === null || details === undefined) {
    return null
  }

  if (!isObject(details)) {
    throw unexpectedResponse()
  }

  return Object.fromEntries(
    Object.entries(details).filter(
      ([, value]) => isSimple(value) || (Array.isArray(value) && value.every((item) => typeof item === 'string')),
    ),
  )
}

function readActor(actor) {
  if (actor === null || actor === undefined) {
    return null
  }

  if (!isObject(actor) || !isText(actor.id) || !isText(actor.name)) {
    throw unexpectedResponse()
  }

  return { id: actor.id, name: actor.name, role: ROLES.includes(actor.role) ? actor.role : null }
}

function readEvent(data) {
  if (!isObject(data) || !isText(data.id) || !isText(data.action) || !isText(data.createdAt)) {
    throw unexpectedResponse()
  }

  return {
    id: data.id,
    action: data.action,
    actor: readActor(data.actor),
    entityType: typeof data.entityType === 'string' ? data.entityType : '',
    entityId: typeof data.entityId === 'string' ? data.entityId : '',
    details: readDetails(data.details),
    createdAt: data.createdAt,
  }
}

/** Uma página de eventos do período (datas "AAAA-MM-DD", inclusive), a partir do cursor. */
export async function fetchAudit({ from, to, cursor }, signal) {
  const query = new URLSearchParams({ from, to })

  if (cursor) {
    query.set('cursor', cursor)
  }

  const data = await apiRequest(`/api/admin/audit?${query}`, { signal })

  if (!Array.isArray(data?.events)) {
    throw unexpectedResponse()
  }

  return { events: data.events.map(readEvent), nextCursor: isText(data.nextCursor) ? data.nextCursor : null }
}
