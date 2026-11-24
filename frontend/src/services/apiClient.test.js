import { afterEach, describe, expect, it, vi } from 'vitest'
import { errorMessages } from '../content/errors.js'
import { ApiError, apiRequest } from './apiClient.js'

afterEach(() => {
  vi.unstubAllGlobals()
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
    stubFetch(jsonResponse({ data: { user: { id: 1 } } }))

    await expect(apiRequest('/api/auth/me')).resolves.toEqual({ user: { id: 1 } })
  })

  it('envia o cookie só na mesma origem e não manda corpo em GET', async () => {
    const fetchMock = stubFetch(jsonResponse({ data: {} }))

    await apiRequest('/api/auth/me')

    const [url, options] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/auth/me')
    expect(options.credentials).toBe('same-origin')
    expect(options.method).toBe('GET')
    expect(options.body).toBeUndefined()
  })

  it('em POST envia sempre Content-Type JSON e corpo JSON', async () => {
    const fetchMock = stubFetch(jsonResponse({ data: {} }))

    await apiRequest('/api/auth/login', { method: 'POST', body: { email: 'a@b.com', password: 'x' } })

    const [, options] = fetchMock.mock.calls[0]
    expect(options.method).toBe('POST')
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(JSON.parse(options.body)).toEqual({ email: 'a@b.com', password: 'x' })
  })

  it('em POST sem corpo envia {} (logout) e aceita 204', async () => {
    const fetchMock = stubFetch(new Response(null, { status: 204 }))

    await expect(apiRequest('/api/auth/logout', { method: 'POST' })).resolves.toBeNull()

    const [, options] = fetchMock.mock.calls[0]
    expect(options.headers['Content-Type']).toBe('application/json')
    expect(options.body).toBe('{}')
  })

  it('não usa localStorage nem sessionStorage', async () => {
    const storage = { getItem: vi.fn(), setItem: vi.fn() }
    vi.stubGlobal('localStorage', storage)
    vi.stubGlobal('sessionStorage', storage)
    stubFetch(jsonResponse({ data: {} }))

    await apiRequest('/api/auth/me')

    expect(storage.getItem).not.toHaveBeenCalled()
    expect(storage.setItem).not.toHaveBeenCalled()
  })

  it('expõe status, código e mensagem de um erro da API', async () => {
    stubFetch(
      jsonResponse(
        { error: { code: 'INVALID_CREDENTIALS', message: 'E-mail ou senha incorretos.' } },
        { status: 401 },
      ),
    )

    const error = await captureError(apiRequest('/api/auth/login', { method: 'POST', body: {} }))

    expect(error).toBeInstanceOf(ApiError)
    expect(error.status).toBe(401)
    expect(error.code).toBe('INVALID_CREDENTIALS')
    expect(error.message).toBe('E-mail ou senha incorretos.')
    expect(error.details).toBeUndefined()
  })

  it('expõe os details de um erro de validação (422)', async () => {
    const details = [{ field: 'phone', message: 'Informe um telefone brasileiro válido, com DDD.' }]
    stubFetch(
      jsonResponse(
        { error: { code: 'VALIDATION_ERROR', message: 'Dados inválidos.', details } },
        { status: 422 },
      ),
    )

    const error = await captureError(apiRequest('/api/auth/register', { method: 'POST', body: {} }))

    expect(error.status).toBe(422)
    expect(error.code).toBe('VALIDATION_ERROR')
    expect(error.details).toEqual(details)
  })

  it('lê o Retry-After (segundos) de um 429', async () => {
    stubFetch(
      jsonResponse(
        { error: { code: 'TOO_MANY_ATTEMPTS', message: 'Muitas tentativas.' } },
        { status: 429, headers: { 'Content-Type': 'application/json', 'Retry-After': '900' } },
      ),
    )

    const error = await captureError(apiRequest('/api/auth/login', { method: 'POST', body: {} }))

    expect(error.status).toBe(429)
    expect(error.retryAfter).toBe(900)
  })

  it('ignora um Retry-After que não é um número de segundos', async () => {
    stubFetch(
      jsonResponse(
        { error: { code: 'TOO_MANY_REQUESTS', message: 'Muitas tentativas.' } },
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json',
            'Retry-After': 'Wed, 21 Oct 2026 07:28:00 GMT',
          },
        },
      ),
    )

    const error = await captureError(apiRequest('/api/auth/login', { method: 'POST', body: {} }))

    expect(error.retryAfter).toBeNull()
  })

  it('transforma falha de rede em uma mensagem clara', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }),
    )

    const error = await captureError(apiRequest('/api/auth/me'))

    expect(error).toBeInstanceOf(ApiError)
    expect(error.code).toBe('NETWORK_ERROR')
    expect(error.status).toBe(0)
    expect(error.message).toBe(errorMessages.network)
  })

  it('trata servidor fora do ar (resposta que não é JSON) como indisponível', async () => {
    stubFetch(new Response('Bad Gateway', { status: 502 }))

    const error = await captureError(apiRequest('/api/auth/me'))

    expect(error.code).toBe('SERVER_UNAVAILABLE')
    expect(error.status).toBe(502)
    expect(error.message).toBe(errorMessages.server)
  })

  it('trata resposta de erro 4xx sem JSON como erro inesperado', async () => {
    stubFetch(new Response('Not Found', { status: 404 }))

    const error = await captureError(apiRequest('/api/auth/me'))

    expect(error.code).toBe('UNEXPECTED_ERROR')
    expect(error.message).toBe(errorMessages.unexpected)
  })

  it('repassa o cancelamento sem convertê-lo em ApiError', async () => {
    const abort = new DOMException('Aborted', 'AbortError')
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw abort
      }),
    )

    await expect(apiRequest('/api/auth/me')).rejects.toBe(abort)
  })

  describe('tempo limite', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    // fetch que só termina quando o sinal é abortado, como um servidor que não responde.
    function stubHangingFetch() {
      vi.stubGlobal(
        'fetch',
        vi.fn(
          (_path, { signal }) =>
            new Promise((_resolve, reject) => {
              if (signal.aborted) {
                reject(new DOMException('Aborted', 'AbortError'))
              }
              signal.addEventListener('abort', () =>
                reject(new DOMException('Aborted', 'AbortError')),
              )
            }),
        ),
      )
    }

    it('depois de 10 s sem resposta vira NETWORK_ERROR com mensagem de demora', async () => {
      vi.useFakeTimers()
      stubHangingFetch()

      const pending = captureError(apiRequest('/api/auth/me'))
      await vi.advanceTimersByTimeAsync(10_000)
      const error = await pending

      expect(error).toBeInstanceOf(ApiError)
      expect(error.code).toBe('NETWORK_ERROR')
      expect(error.status).toBe(0)
      expect(error.message).toBe(errorMessages.timeout)
    })

    it('não estoura antes dos 10 s', async () => {
      vi.useFakeTimers()
      stubHangingFetch()

      let settled = false
      apiRequest('/api/auth/me').then(
        () => (settled = true),
        () => (settled = true),
      )
      await vi.advanceTimersByTimeAsync(9_999)

      expect(settled).toBe(false)
      vi.clearAllTimers()
    })

    it('o cancelamento de quem chamou continua sendo AbortError, não NETWORK_ERROR', async () => {
      stubHangingFetch()
      const controller = new AbortController()

      const pending = captureError(apiRequest('/api/auth/me', { signal: controller.signal }))
      controller.abort()
      const error = await pending

      expect(error.name).toBe('AbortError')
      expect(error).not.toBeInstanceOf(ApiError)
    })

    it('um sinal já cancelado antes da chamada também não vira erro de rede', async () => {
      stubHangingFetch()
      const controller = new AbortController()
      controller.abort()

      const error = await captureError(apiRequest('/api/auth/me', { signal: controller.signal }))

      expect(error.name).toBe('AbortError')
    })

    it('limpa o temporizador quando a resposta chega', async () => {
      vi.useFakeTimers()
      vi.stubGlobal('fetch', vi.fn(async () => jsonResponse({ data: {} })))

      await apiRequest('/api/auth/me')

      expect(vi.getTimerCount()).toBe(0)
    })
  })
})
