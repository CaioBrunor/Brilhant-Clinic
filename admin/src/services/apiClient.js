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

let unauthenticatedHandler = null
let forbiddenHandler = null

/**
 * Registra quem encerra a sessão local quando a API responde 401 UNAUTHENTICATED no meio do
 * uso (sessão vencida, por inatividade ou por limite, ou encerrada em outro lugar). Fica aqui,
 * e não em cada tela, para que nenhuma chamada futura esqueça de tratar o caso.
 */
export function setUnauthenticatedHandler(handler) {
  unauthenticatedHandler = handler
}

/**
 * Registra quem relê as permissões quando uma chamada recebe 403 `FORBIDDEN` (falta de permissão: a
 * proprietária pode ter desligado algo desde o último `/auth/me`). O 403 de origem recusada
 * (`FORBIDDEN_ORIGIN`) não é isto. Quem registra decide como evitar chamadas repetidas.
 */
export function setForbiddenHandler(handler) {
  forbiddenHandler = handler
}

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

  // O servidor recusa o pedido quando a origem não confere (defesa contra CSRF). Não é falta de
  // permissão: a mensagem é a própria, e as telas a mostram como mostram uma falha de comunicação.
  if (apiError?.code === 'FORBIDDEN_ORIGIN') {
    return new ApiError({ status: response.status, code: 'FORBIDDEN_ORIGIN', message: errorMessages.origin, retryAfter })
  }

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
 * Chamada à API do painel (mesma origem; o cookie de sessão vai sozinho e nada fica no
 * navegador). Devolve o conteúdo de `{ data }` (ou null no 204). Em falha, lança ApiError.
 * Toda escrita leva corpo e Content-Type JSON, como a API exige; a exceção é um `Blob` no corpo (a foto
 * de perfil), enviado cru com o próprio Content-Type. O `Origin` quem põe é o navegador.
 * `endsSessionOn401: false` é para a checagem inicial da sessão, em que o 401 é esperado.
 */
export async function apiRequest(
  path,
  { method = 'GET', body, signal, endsSessionOn401 = true } = {},
) {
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
    return await send(path, { method, body, signal: controller.signal, endsSessionOn401 })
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

async function send(path, { method, body, signal, endsSessionOn401 }) {
  const options = {
    method,
    credentials: 'same-origin',
    headers: { Accept: 'application/json' },
    signal,
  }

  if (method !== 'GET' && body instanceof Blob) {
    options.headers['Content-Type'] = body.type
    options.body = body
  } else if (method !== 'GET') {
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
    const error = buildError(response, json)

    if (endsSessionOn401 && error.code === 'UNAUTHENTICATED') {
      unauthenticatedHandler?.()
    }

    if (error.status === 403 && error.code === 'FORBIDDEN') {
      forbiddenHandler?.()
    }

    throw error
  }

  return json?.data ?? null
}
