import { errorMessages } from '../content/errors.js'

/** Erro devolvido pela API ou por falha de comunicação. `status` 0 = sem resposta. */
export class ApiError extends Error {
  constructor({ status, code, message, details, retryAfter = null }) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.details = details
    this.retryAfter = retryAfter
  }
}

// Sem resposta em 10 s, a chamada falha: "Verificando sua sessão" e "Entrando" não ficam presos.
const REQUEST_TIMEOUT_MS = 10_000

// O Retry-After da API é um número de segundos; a forma de data HTTP não é usada.
function parseRetryAfter(value) {
  return /^\d+$/.test(value ?? '') ? Number(value) : null
}

async function readJson(response) {
  try {
    return await response.json()
  } catch {
    return null
  }
}

function buildError(response, body) {
  const retryAfter = parseRetryAfter(response.headers.get('Retry-After'))
  const apiError = body?.error

  if (apiError?.code) {
    return new ApiError({
      status: response.status,
      code: apiError.code,
      message: apiError.message,
      details: apiError.details,
      retryAfter,
    })
  }

  // Sem o formato { error }: proxy ou servidor fora do ar, ou resposta inesperada.
  const unavailable = response.status >= 500
  return new ApiError({
    status: response.status,
    code: unavailable ? 'SERVER_UNAVAILABLE' : 'UNEXPECTED_ERROR',
    message: unavailable ? errorMessages.server : errorMessages.unexpected,
    retryAfter,
  })
}

/**
 * Chamada à API (mesma origem; o cookie de sessão vai sozinho e nada fica no navegador).
 * Devolve o conteúdo de `{ data }` (ou null no 204). Em falha, lança ApiError.
 * Todo POST leva corpo e Content-Type JSON, como a API exige.
 */
export async function apiRequest(path, { method = 'GET', body, signal } = {}) {
  // Um sinal próprio junta o cancelamento de quem chamou com o tempo limite.
  const controller = new AbortController()
  let timedOut = false
  const timer = setTimeout(() => {
    timedOut = true
    controller.abort()
  }, REQUEST_TIMEOUT_MS)
  const cancel = () => controller.abort()

  if (signal?.aborted) {
    cancel()
  } else {
    signal?.addEventListener('abort', cancel, { once: true })
  }

  try {
    return await send(path, { method, body, signal: controller.signal })
  } catch (error) {
    if (timedOut) {
      throw new ApiError({ status: 0, code: 'NETWORK_ERROR', message: errorMessages.timeout })
    }
    throw error
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', cancel)
  }
}

async function send(path, { method, body, signal }) {
  const options = {
    method,
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    signal,
  }

  if (method !== 'GET') {
    options.headers['Content-Type'] = 'application/json'
    options.body = JSON.stringify(body ?? {})
  }

  let response
  try {
    response = await fetch(path, options)
  } catch (error) {
    if (error?.name === 'AbortError') {
      throw error
    }
    throw new ApiError({ status: 0, code: 'NETWORK_ERROR', message: errorMessages.network })
  }

  if (response.status === 204) {
    return null
  }

  const json = await readJson(response)

  if (!response.ok) {
    throw buildError(response, json)
  }

  return json?.data ?? null
}
