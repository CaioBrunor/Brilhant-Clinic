import { errorMessages } from '../content/errors.js'
import { faceRegionLabels } from '../content/settings.js'
import { ApiError, apiRequest } from './apiClient.js'
import { readStockAlerts } from './stockApi.js'

/*
 * Agenda, pedidos e bloqueios (docs/painel-administrativo.md, seções 8.3 e 8.4). Cada resposta sai
 * de um mapeador explícito: só os campos listados aqui chegam às telas. Assim, um campo a mais na
 * resposta (por exemplo, de dinheiro) nunca é renderizado, para nenhum perfil. Uma resposta sem o
 * formato esperado (como o index.html no lugar da API) é tratada como erro inesperado.
 */
const BASE = '/api/admin'

const SOURCES = ['SITE', 'OFFSITE']
// Ações que viram uma chamada POST em /appointments/:id/<ação>.
const RUNNABLE_ACTIONS = ['confirm', 'decline', 'approve', 'reject', 'withdraw', 'cancel', 'complete', 'noShow', 'reopen']
// `reportIncome` (informar o valor recebido) só existe para a proprietária e vai pelo Financeiro,
// não por aqui: o allowedActions a traz, mas esta chamada não a executa.
const ACTIONS = [...RUNNABLE_ACTIONS, 'reportIncome']

// A ação `noShow` fica em /no-show; as demais têm o mesmo nome do caminho.
const ACTION_PATHS = { noShow: 'no-show' }

function unexpectedResponse() {
  return new ApiError({ status: 200, code: 'UNEXPECTED_ERROR', message: errorMessages.unexpected })
}

const isText = (value) => typeof value === 'string' && value.length > 0
const isObject = (value) => value !== null && typeof value === 'object'

// Só a chave e o nome da região: o preço copiado no pedido nunca chega às telas da agenda (nem à folha da consulta).
function readFaceRegions(list) {
  if (!Array.isArray(list)) {
    return []
  }

  return list
    .filter((region) => isObject(region) && isText(region.key))
    .map((region) => ({ key: region.key, label: isText(region.label) ? region.label : (faceRegionLabels[region.key] ?? region.key) }))
}

export function readAppointment(data) {
  if (
    !isObject(data) ||
    !isText(data.id) ||
    !isText(data.status) ||
    !SOURCES.includes(data.source) ||
    !isText(data.startsAt) ||
    !isText(data.endsAt) ||
    !isText(data.service?.name) ||
    !isText(data.professional?.name) ||
    !isText(data.patient?.name) ||
    typeof data.patient.phone !== 'string' ||
    !Array.isArray(data.allowedActions)
  ) {
    throw unexpectedResponse()
  }

  return {
    id: data.id,
    status: data.status,
    source: data.source,
    startsAt: data.startsAt,
    endsAt: data.endsAt,
    service: { id: data.service.id, name: data.service.name },
    professional: { id: data.professional.id, name: data.professional.name },
    faceRegions: readFaceRegions(data.faceRegions),
    faceRegionsDeferred: data.faceRegionsDeferred === true,
    patient: { type: data.patient.type, name: data.patient.name, phone: data.patient.phone },
    createdAt: data.createdAt ?? null,
    createdBy: isObject(data.createdBy) ? { id: data.createdBy.id, name: data.createdBy.name } : null,
    allowedActions: data.allowedActions.filter((action) => ACTIONS.includes(action)),
  }
}

function readList(list, read) {
  if (!Array.isArray(list)) {
    throw unexpectedResponse()
  }

  return list.map(read)
}

function readBlock(data) {
  if (!isObject(data) || !isText(data.id) || !isText(data.startsAt) || !isText(data.endsAt)) {
    throw unexpectedResponse()
  }

  return {
    id: data.id,
    professionalId: data.professionalId,
    startsAt: data.startsAt,
    endsAt: data.endsAt,
    allDay: data.allDay === true,
    reason: typeof data.reason === 'string' ? data.reason : null,
  }
}

const query = (params) => {
  const text = new URLSearchParams(Object.entries(params).filter(([, value]) => value)).toString()

  return text ? `?${text}` : ''
}

/** Consultas do intervalo (dias locais, inclusive), em todos os estados, por horário. */
export async function fetchAppointments({ from, to }, signal) {
  const data = await apiRequest(`${BASE}/appointments${query({ from, to })}`, { signal })

  return readList(data?.appointments, readAppointment)
}

export async function fetchAppointment(id, signal) {
  const data = await apiRequest(`${BASE}/appointments/${encodeURIComponent(id)}`, { signal })

  return readAppointment(data?.appointment)
}

/** Os três grupos de pendências (até 100 por grupo) e o cursor da próxima página. */
export async function fetchPending({ cursor } = {}, signal) {
  const data = await apiRequest(`${BASE}/appointments/pending${query({ cursor })}`, { signal })

  return {
    requested: readList(data?.requested, readAppointment),
    pendingApproval: readList(data?.pendingApproval, readAppointment),
    awaitingOutcome: readList(data?.awaitingOutcome, readAppointment),
    nextCursor: isText(data.nextCursor) ? data.nextCursor : null,
  }
}

/** Números do contador. Esta rota não renova a sessão: a consulta automática não a mantém viva. */
export async function fetchPendingCount(signal) {
  const data = await apiRequest(`${BASE}/appointments/pending-count`, { signal })
  const counts = [data?.requested, data?.pendingApproval, data?.awaitingOutcome]

  if (!counts.every(Number.isInteger)) {
    throw unexpectedResponse()
  }

  return {
    requested: data.requested,
    pendingApproval: data.pendingApproval,
    awaitingOutcome: data.awaitingOutcome,
  }
}

/**
 * Uma ação de estado (confirmar, recusar, compareceu...). Nunca leva valor. Devolve a consulta nova; se a ação
 * concluiu a consulta e algum produto do estoque acabou, a consulta vem com `stockAlerts` (os produtos que
 * acabaram, sem dinheiro). Sem produto acabado, a chave não existe.
 */
export async function runAppointmentAction(action, id) {
  if (!RUNNABLE_ACTIONS.includes(action)) {
    throw new Error(`Ação desconhecida: ${action}`)
  }

  const path = ACTION_PATHS[action] ?? action
  const data = await apiRequest(`${BASE}/appointments/${encodeURIComponent(id)}/${path}`, {
    method: 'POST',
  })

  const appointment = readAppointment(data?.appointment)
  const stockAlerts = readStockAlerts(data?.stockAlerts)

  return stockAlerts.length > 0 ? { ...appointment, stockAlerts } : appointment
}

/** Registra uma consulta feita por fora (paciente avulso: só nome e telefone). */
export async function createAppointment(body) {
  const data = await apiRequest(`${BASE}/appointments`, { method: 'POST', body })

  return readAppointment(data?.appointment)
}

/** Procedimentos para o formulário, com as regiões ligadas (só chave e nome). Sem preço: o painel da agenda nunca mostra dinheiro. */
export async function fetchServices(signal) {
  const data = await apiRequest(`${BASE}/services`, { signal })

  return readList(data?.services, (service) => {
    if (!isObject(service) || !isText(service.id) || !isText(service.name)) {
      throw unexpectedResponse()
    }

    return {
      id: service.id,
      name: service.name,
      category: service.category,
      durationMinutes: service.durationMinutes,
      active: service.active !== false,
      faceRegions: readFaceRegions(service.faceRegions),
    }
  })
}

export async function fetchProfessionals(signal) {
  const data = await apiRequest(`${BASE}/professionals`, { signal })

  return readList(data?.professionals, (professional) => {
    if (!isObject(professional) || !isText(professional.id) || !isText(professional.name)) {
      throw unexpectedResponse()
    }

    return { id: professional.id, name: professional.name }
  })
}

export async function fetchBlocks({ from, to }, signal) {
  const data = await apiRequest(`${BASE}/blocks${query({ from, to })}`, { signal })

  return readList(data?.blocks, readBlock)
}

/** Cria o bloqueio. Não cancela consultas: `conflicts` lista as que ele atinge, para avisar os pacientes. */
export async function createBlock(body) {
  const data = await apiRequest(`${BASE}/blocks`, { method: 'POST', body })

  return {
    block: readBlock(data?.block),
    conflicts: readList(data?.conflicts ?? [], readAppointment),
  }
}

export function deleteBlock(id) {
  return apiRequest(`${BASE}/blocks/${encodeURIComponent(id)}`, { method: 'DELETE' })
}
