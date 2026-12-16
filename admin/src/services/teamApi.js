import { errorMessages } from '../content/errors.js'
import { ApiError, apiRequest } from './apiClient.js'

/*
 * Equipe (docs/painel-administrativo.md, 5.5 e 8.8), só da proprietária (`staff.manage`). Convidar,
 * redefinir o acesso e desativar pedem o código do app autenticador (`reauthCode`; o código de
 * recuperação nunca vale). O link de primeiro acesso (`setupUrl`) aparece só na resposta de convidar
 * ou de redefinir: quem chama o guarda só em memória, nunca em armazenamento nem em endereço.
 * Cada resposta sai de um mapeador explícito.
 */
const BASE = '/api/admin/staff'
const ROLES = ['OWNER', 'RECEPTION']
const STATUSES = ['PENDING_SETUP', 'ACTIVE', 'DISABLED']
// O convite vai no fragmento (#convite=...): o navegador não o envia ao servidor nem no Referer.
const INVITE_FRAGMENT = /^#convite=[A-Za-z0-9_-]{16,128}$/

function unexpectedResponse() {
  return new ApiError({ status: 200, code: 'UNEXPECTED_ERROR', message: errorMessages.unexpected })
}

const isText = (value) => typeof value === 'string' && value.length > 0
const isTextOrNull = (value) => value === null || isText(value)

function readStaff(data) {
  if (
    data === null ||
    typeof data !== 'object' ||
    !isText(data.id) ||
    !isText(data.name) ||
    !isText(data.email) ||
    !ROLES.includes(data.role) ||
    !STATUSES.includes(data.status) ||
    !isTextOrNull(data.firstAccessCompletedAt ?? null) ||
    !isTextOrNull(data.lastLoginAt ?? null) ||
    !Number.isInteger(data.failedLoginsSinceLastLogin ?? 0) ||
    typeof (data.codeLocked ?? false) !== 'boolean' ||
    !isTextOrNull(data.photoVersion ?? null) ||
    !(data.permissions === undefined || data.permissions === null || (Array.isArray(data.permissions) && data.permissions.every(isText)))
  ) {
    throw unexpectedResponse()
  }

  return {
    id: data.id,
    name: data.name,
    email: data.email,
    role: data.role,
    status: data.status,
    firstAccessCompletedAt: data.firstAccessCompletedAt ?? null,
    lastLoginAt: data.lastLoginAt ?? null,
    failedLoginsSinceLastLogin: data.failedLoginsSinceLastLogin ?? 0,
    codeLocked: data.codeLocked ?? false,
    photoVersion: data.photoVersion ?? null,
    // As permissões ligadas (só da recepção): null na proprietária e quando o servidor não as manda.
    permissions: data.permissions ?? null,
  }
}

// O link só vale se for um endereço http(s) de `/primeiro-acesso` com o convite no fragmento.
function readSetupUrl(value) {
  let url

  try {
    url = new URL(value)
  } catch {
    throw unexpectedResponse()
  }

  if (!['http:', 'https:'].includes(url.protocol) || url.pathname !== '/primeiro-acesso' || url.search || !INVITE_FRAGMENT.test(url.hash)) {
    throw unexpectedResponse()
  }

  return url.href
}

function readInvite(data) {
  if (!isText(data?.expiresAt)) {
    throw unexpectedResponse()
  }

  return { staff: readStaff(data.staff), setupUrl: readSetupUrl(data.setupUrl), expiresAt: data.expiresAt }
}

/** Todas as pessoas da equipe (proprietária e recepção). */
export async function fetchStaff(signal) {
  const data = await apiRequest(BASE, { signal })

  if (!Array.isArray(data?.staff)) {
    throw unexpectedResponse()
  }

  return data.staff.map(readStaff)
}

/** Convida uma pessoa da recepção. Devolve a pessoa, o link de primeiro acesso (uma vez) e a validade. */
export async function inviteStaff({ name, email, reauthCode }) {
  return readInvite(await apiRequest(BASE, { method: 'POST', body: { name, email, reauthCode } }))
}

/** Apaga senha, app e sessões da pessoa e gera um link novo (também reativa uma conta desativada). */
export async function resetAccess(id, { reauthCode }) {
  return readInvite(
    await apiRequest(`${BASE}/${encodeURIComponent(id)}/reset-access`, { method: 'POST', body: { reauthCode } }),
  )
}

/** Desativa a conta e encerra as sessões. A conta fica (a auditoria aponta para ela). */
export async function disableStaff(id, { reauthCode }) {
  const data = await apiRequest(`${BASE}/${encodeURIComponent(id)}/disable`, { method: 'POST', body: { reauthCode } })

  return { staff: readStaff(data?.staff) }
}

/** O estado de agora das permissões da pessoa (a folha abre sempre com isto, nunca com um padrão presumido). */
export async function fetchPermissions(id, signal) {
  const data = await apiRequest(`${BASE}/${encodeURIComponent(id)}/permissions`, { signal })

  if (!Array.isArray(data?.permissions) || !data.permissions.every(isText)) {
    throw unexpectedResponse()
  }

  return data.permissions
}

/** Grava o conjunto INTEIRO de permissões da pessoa; pede o código do app (`reauthCode`). */
export async function savePermissions(id, { permissions, reauthCode }) {
  const data = await apiRequest(`${BASE}/${encodeURIComponent(id)}/permissions`, {
    method: 'PUT',
    body: { permissions, reauthCode },
  })

  return { staff: readStaff(data?.staff) }
}
