import { errorMessages } from '../content/errors.js'
import { ApiError, apiRequest } from './apiClient.js'

// Uma resposta 200 que não tem o formato esperado (por exemplo, o index.html servido no lugar
// da API) não pode virar sessão: é tratada como erro inesperado.
function unexpectedResponse() {
  return new ApiError({ status: 200, code: 'UNEXPECTED_ERROR', message: errorMessages.unexpected })
}

function readUser(data) {
  if (!data?.user || typeof data.user !== 'object') {
    throw unexpectedResponse()
  }

  return data.user
}

/** Usuário da sessão atual. Sem sessão, lança ApiError 401. */
export async function fetchCurrentUser(signal) {
  return readUser(await apiRequest('/api/auth/me', { signal }))
}

/** `remember`: sessão de até 30 dias neste aparelho; sem ele, acaba ao fechar o navegador. */
export async function loginRequest({ email, password, remember = false }) {
  return readUser(
    await apiRequest('/api/auth/login', { method: 'POST', body: { email, password, remember } }),
  )
}

function readMessage(data) {
  if (typeof data?.message !== 'string') {
    throw unexpectedResponse()
  }

  return data.message
}

/** Cadastro neutro: devolve só a mensagem da API; não cria sessão. */
export async function registerRequest({ name, email, phone, password }) {
  return readMessage(
    await apiRequest('/api/auth/register', {
      method: 'POST',
      body: { name, email, phone, password },
    }),
  )
}

/**
 * Pede o código de recuperação. A resposta é a mesma com e sem conta para o e-mail (não revela
 * quem é paciente); devolve a mensagem da API.
 */
export async function requestPasswordReset({ email }) {
  return readMessage(
    await apiRequest('/api/auth/password-reset/request', { method: 'POST', body: { email } }),
  )
}

/** Troca a senha com o código. Não cria sessão: a pessoa entra depois com a senha nova. */
export async function confirmPasswordReset({ email, code, password }) {
  return readMessage(
    await apiRequest('/api/auth/password-reset/confirm', {
      method: 'POST',
      body: { email, code, password },
    }),
  )
}

export function logoutRequest() {
  return apiRequest('/api/auth/logout', { method: 'POST' })
}

/** Atualiza nome e/ou telefone. Devolve o usuário já com os dados novos. */
export async function updateProfileRequest(changes) {
  return readUser(await apiRequest('/api/auth/me', { method: 'PATCH', body: changes }))
}
