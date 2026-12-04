import { errorMessages } from '../content/errors.js'
import { ApiError, apiRequest } from './apiClient.js'

/*
 * Chamadas à API do painel (docs/painel-administrativo.md, seção 8). Cada função confere o
 * formato da resposta: um 200 que não tem o formato esperado (por exemplo, o index.html
 * servido no lugar da API) não vira sessão nem dado, é tratado como erro inesperado.
 */
const BASE = '/api/admin'

const ROLES = ['OWNER', 'RECEPTION']
const RECOVERY_CODE_COUNT = 10

function unexpectedResponse() {
  return new ApiError({ status: 200, code: 'UNEXPECTED_ERROR', message: errorMessages.unexpected })
}

const isText = (value) => typeof value === 'string' && value.length > 0

function readStaff(staff) {
  if (
    !staff ||
    typeof staff !== 'object' ||
    !isText(staff.name) ||
    !ROLES.includes(staff.role) ||
    // `photoVersion`: a versão da foto (para o endereço da imagem), ou ausente/null sem foto.
    !(staff.photoVersion === undefined || staff.photoVersion === null || isText(staff.photoVersion))
  ) {
    throw unexpectedResponse()
  }

  return staff
}

function readRecoveryCodes(data) {
  const codes = data?.recoveryCodes

  if (!Array.isArray(codes) || codes.length !== RECOVERY_CODE_COUNT || !codes.every(isText)) {
    throw unexpectedResponse()
  }

  return codes
}

/** Pessoa e permissões da sessão atual. Sem sessão, lança ApiError 401 (esperado ao abrir o app). */
export async function fetchSession(signal) {
  const data = await apiRequest(`${BASE}/auth/me`, { signal, endsSessionOn401: false })
  const permissions = data?.permissions

  if (!Array.isArray(permissions) || !permissions.every(isText)) {
    throw unexpectedResponse()
  }

  return { staff: readStaff(data.staff), permissions }
}

/**
 * Entrada com os três fatores. Devolve o resumo para o aviso da primeira tela: o acesso anterior,
 * as entradas recusadas desde então e o uso de um código de recuperação. As permissões vêm do /me.
 */
export async function loginRequest({ email, password, code }) {
  const data = await apiRequest(`${BASE}/auth/login`, {
    method: 'POST',
    body: { email, password, code },
    endsSessionOn401: false,
  })

  readStaff(data?.staff)

  if (
    typeof data.failedLoginsSinceLastLogin !== 'number' ||
    typeof data.usedRecoveryCode !== 'boolean' ||
    !(data.previousLoginAt === null || isText(data.previousLoginAt))
  ) {
    throw unexpectedResponse()
  }

  return {
    previousLoginAt: data.previousLoginAt,
    failedLoginsSinceLastLogin: data.failedLoginsSinceLastLogin,
    usedRecoveryCode: data.usedRecoveryCode,
    recoveryCodesRemaining: data.recoveryCodesRemaining ?? null,
  }
}

export function logoutRequest() {
  return apiRequest(`${BASE}/auth/logout`, { method: 'POST', endsSessionOn401: false })
}

/**
 * Primeiro acesso, passo 1: confere o convite e recebe o segredo do autenticador (pendente).
 * Chamar de novo gera outro segredo; por isso a tela chama uma vez só.
 */
export async function startSetup(token) {
  const data = await apiRequest(`${BASE}/setup/start`, { method: 'POST', body: { token } })
  const { staff, totp } = data ?? {}

  if (!isText(staff?.name) || !isText(staff?.email) || !isText(totp?.secret) || !isText(totp?.otpauthUri)) {
    throw unexpectedResponse()
  }

  return { name: staff.name, email: staff.email, secret: totp.secret, otpauthUri: totp.otpauthUri }
}

/** Primeiro acesso, passo final: grava a senha, ativa o autenticador e devolve os códigos de recuperação. */
export async function completeSetup({ token, password, code }) {
  return readRecoveryCodes(
    await apiRequest(`${BASE}/setup/complete`, { method: 'POST', body: { token, password, code } }),
  )
}

/** Troca a senha. Pede o código do app (reautenticação); as outras sessões são encerradas. */
export function changePassword({ currentPassword, newPassword, code }) {
  return apiRequest(`${BASE}/auth/password`, {
    method: 'POST',
    body: { currentPassword, newPassword, code },
  })
}

/** Gera 10 códigos de recuperação novos; os antigos deixam de valer. */
export async function generateRecoveryCodes({ code }) {
  return readRecoveryCodes(
    await apiRequest(`${BASE}/auth/recovery-codes`, { method: 'POST', body: { code } }),
  )
}

export function revokeOtherSessions({ code }) {
  return apiRequest(`${BASE}/auth/sessions/revoke-others`, { method: 'POST', body: { code } })
}

/**
 * Envia a foto de perfil (docs/painel-administrativo.md, rota PUT /auth/photo): os bytes crus, JPEG ou
 * WebP de 256 x 256, no máximo 100 KB. Devolve a versão nova da foto, que vai no endereço da imagem.
 */
export async function uploadProfilePhoto(photo) {
  const data = await apiRequest(`${BASE}/auth/photo`, { method: 'PUT', body: photo })

  if (!isText(data?.photoVersion)) {
    throw unexpectedResponse()
  }

  return data.photoVersion
}

/** Remove a foto de perfil. Devolve null: a pessoa fica sem foto. */
export async function removeProfilePhoto() {
  const data = await apiRequest(`${BASE}/auth/photo`, { method: 'DELETE' })

  if (data?.photoVersion !== null) {
    throw unexpectedResponse()
  }

  return null
}

/**
 * Endereço da imagem de uma pessoa da equipe, para o `<img src>`. A versão no endereço faz o navegador
 * guardar a imagem e buscar de novo só quando a foto muda. Sem foto, null.
 */
export function staffPhotoUrl(staffId, photoVersion) {
  if (!isText(photoVersion)) {
    return null
  }

  return `/api/admin/staff-photos/${encodeURIComponent(staffId)}?v=${encodeURIComponent(photoVersion)}`
}
