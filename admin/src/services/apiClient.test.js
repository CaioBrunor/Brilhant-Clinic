import { afterEach, describe, expect, it, vi } from 'vitest'
import { errorMessages } from '../content/errors.js'
import { ApiError, apiRequest, setUnauthenticatedHandler } from './apiClient.js'

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
  setUnauthenticatedHandler(null)
})

function stubFetch(response) {
  const fetchMock = vi.fn(async () => response)
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function jsonResponse(body, init = {}) {
  return new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  })
}

async function captureError(promise) {
  try {
    await promise
  } catch (error) {
    return error
  }
  throw new Error('A requisição deveria ter falhado.')
}

describe('apiRequest', () => {
  it('lê { data } de uma resposta de sucesso', async () => {
    stubFetch(jsonResponse({ data: { staff: { id: '1' } } }))

    await expect(apiRequest('/api/admin/auth/me')).resolves.toEqual({ staff: { id: '1' } })
  })

  it('envia o cookie só na mesma origem e não manda corpo em GET', async () => {
    const fetchMock = stubFetch(jsonResponse({ data: {} }))

    await apiRequest('/api/admin/auth/me')

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/admin/auth/me')
    expect(options.credentials).toBe('same-origin')
    expect(options.method).toBe('GET')
    expect(options.body).toBeUndefined()
  })

  it('em POST envia Content-Type JSON e corpo JSON; sem corpo, envia {} e aceita 204', async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }))

    await expect(apiRequest('/api/admin/auth/logout', { method: 'POST' })).resolves.toBeNull()

    const [, options] = fetchMock.mock.calls[0]
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(options.body).toBe('{}')
  })

  it('com um Blob no corpo, envia os bytes crus com o Content-Type dele, sem virar JSON', async () => {
    const fetchMock = stubFetch(jsonResponse({ data: { photoVersion: 'v1' } }))
    const photo = new Blob(['bytes'], { type: 'image/jpeg' })

    await expect(apiRequest('/api/admin/auth/photo', { method: 'PUT', body: photo })).resolves.toEqual({
      photoVersion: 'v1',
    })

    const [, options] = fetchMock.mock.calls[0]
    expect(options.method).toBe('PUT')
    expect(options.body).toBe(photo)
    expect(options.headers['Content-Type']).toBe('image/jpeg')
    expect(options.headers.Accept).toBe('application/json')
    expect(options.credentials).toBe('same-origin')
  })

  it('o envio de Blob traduz o erro da API como qualquer escrita', async () => {
    stubFetch(jsonResponse({ error: { code: 'PAYLOAD_TOO_LARGE', message: 'Grande.' } }, { status: 413 }))
    const photo = new Blob(['bytes'], { type: 'image/jpeg' })

    const error = await captureError(apiRequest('/api/admin/auth/photo', { method: 'PUT', body: photo }))

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(413)
    expect(error.code).toBe('PAYLOAD_TOO_LARGE')
  })

  it('não usa localStorage nem sessionStorage', async () => {
    const storage = { getItem: vi.fn(), setItem: vi.fn() }
    vi.stubGlobal('localStorage', storage)
    vi.stubGlobal('sessionStorage', storage)
    stubFetch(jsonResponse({ data: {} }))

    await apiRequest('/api/admin/auth/me')

    expect(storage.getItem).not.toHaveBeenCalled()
    expect(storage.setItem).not.toHaveBeenCalled()
  })

  it('traduz { error } da API em ApiError, com o Retry-After em segundos', async () => {
    stubFetch(
      jsonResponse(
        { error: { code: 'TOO_MANY_ATTEMPTS', message: 'Muitas tentativas.' } },
        { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '840' } },
      ),
    )

    const error = await captureError(apiRequest('/api/admin/auth/login', { method: 'POST' }))

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(429)
    expect(error.code).toBe('TOO_MANY_ATTEMPTS')
    expect(error.retryAfter).toBe(840)
  })

  it('403 FORBIDDEN_ORIGIN (origem não confere) mantém o código e traz uma mensagem própria, nunca a de falta de permissão', async () => {
    stubFetch(jsonResponse({ error: { code: 'FORBIDDEN_ORIGIN', message: 'Origem da requisição não permitida.' } }, { status: 403 }))

    const error = await captureError(apiRequest('/api/admin/stock/items', { method: 'POST', body: { name: 'x' } }))

    expect(error).toBeInstanceOf(ApiError)
    expect(error.code).toBe('FORBIDDEN_ORIGIN')
    expect(error.status).toBe(403)
    expect(error.message).toBe('Não foi possível confirmar de onde veio o pedido. Recarregue a página e tente de novo.')
  })

  it('resposta sem o formato { error } vira erro genérico (proxy fora do ar)', async () => {
    stubFetch(new Response('<html>Bad gateway</html>', { status: 502 }))

    const error = await captureError(apiRequest('/api/admin/auth/me'))

    expect(error.code).toBe('SERVER_UNAVAILABLE')
    expect(error.message).toBe(errorMessages.server)
  })

  it('sem rede, lança NETWORK_ERROR com status 0', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))

    const error = await captureError(apiRequest('/api/admin/auth/me'))

    expect(error.code).toBe('NETWORK_ERROR')
    expect(error.status).toBe(0)
  })

  it('sem resposta em 10 s, falha com NETWORK_ERROR e a mensagem de tempo esgotado', async () => {
    vi.useFakeTimers()
    vi.stubGlobal(
      'fetch',
      vi.fn(
        (_url, { signal }) =>
          new Promise((_resolve, reject) => {
            signal.addEventListener('abort', () =>
              reject(Object.assign(new Error('aborted'), { name: 'AbortError' })),
            )
          }),
      ),
    )

    const pending = captureError(apiRequest('/api/admin/auth/me'))
    await vi.advanceTimersByTimeAsync(10_000)
    const error = await pending

    expect(error.code).toBe('NETWORK_ERROR')
    expect(error.message).toBe(errorMessages.timeout)
  })
})

describe('sessão encerrada (401 UNAUTHENTICATED)', () => {
  const unauthenticated = () =>
    jsonResponse(
      { error: { code: 'UNAUTHENTICATED', message: 'Sessão inválida.' } },
      { status: 401 },
    )

  it('avisa o tratador registrado e ainda lança o erro', async () => {
    const handler = vi.fn()
    setUnauthenticatedHandler(handler)
    stubFetch(unauthenticated())

    const error = await captureError(apiRequest('/api/admin/appointments'))

    expect(error.code).toBe('UNAUTHENTICATED')
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('não avisa quando a chamada diz que o 401 é esperado (checagem inicial da sessão)', async () => {
    const handler = vi.fn()
    setUnauthenticatedHandler(handler)
    stubFetch(unauthenticated())

    await captureError(apiRequest('/api/admin/auth/me', { endsSessionOn401: false }))

    expect(handler).not.toHaveBeenCalled()
  })

  it('outro 401 (código ou senha de reautenticação errados) não encerra a sessão', async () => {
    const handler = vi.fn()
    setUnauthenticatedHandler(handler)
    stubFetch(
      jsonResponse({ error: { code: 'REAUTH_FAILED', message: 'Código incorreto.' } }, { status: 401 }),
    )

    await captureError(apiRequest('/api/admin/auth/password', { method: 'POST' }))

    expect(handler).not.toHaveBeenCalled()
  })
})
