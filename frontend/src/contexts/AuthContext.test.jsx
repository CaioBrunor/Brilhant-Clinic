// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthProvider } from './AuthContext.jsx'
import { useAuth } from './useAuth.js'

const user = { id: 1, name: 'Maria Souza', email: 'maria@example.com', phone: '+5583988081231' }

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const unauthenticated = () => json({ error: { code: 'UNAUTHENTICATED', message: 'Faça login.' } }, 401)

// Responde por rota ("GET /api/auth/me"); rota não prevista falha o teste.
function stubApi(routes) {
  const fetchMock = vi.fn(async (path, options = {}) => {
    const handler = routes[`${options.method ?? 'GET'} ${path}`]
    if (!handler) {
      throw new Error(`Chamada inesperada: ${options.method} ${path}`)
    }
    return handler(options)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

// A Probe expõe a sessão atual em `latest.auth` para os testes chamarem login, logout e register.
const latest = { auth: null }
function Probe() {
  const auth = useAuth()
  useEffect(() => {
    latest.auth = auth
  })
  return <p data-testid="state">{`${auth.status}|${auth.user?.name ?? ''}`}</p>
}

function renderProvider() {
  render(
    <AuthProvider>
      <Probe />
    </AuthProvider>,
  )
}

const state = () => screen.getByTestId('state').textContent

describe('AuthProvider', () => {
  it('começa carregando e restaura a sessão pelo /api/auth/me', async () => {
    let respond
    const meResponse = new Promise((resolve) => {
      respond = resolve
    })
    stubApi({ 'GET /api/auth/me': () => meResponse })

    renderProvider()

    expect(state()).toBe('loading|')
    respond(json({ data: { user } }))
    await waitFor(() => expect(state()).toBe('authenticated|Maria Souza'))
    // `latest` é atualizado num efeito, depois da renderização.
    await waitFor(() => expect(latest.auth.user).toEqual(user))
  })

  it('fica anônimo quando o /me responde 401', async () => {
    stubApi({ 'GET /api/auth/me': unauthenticated })

    renderProvider()

    await waitFor(() => expect(state()).toBe('anonymous|'))
  })

  it('fica anônimo quando o servidor está fora do ar', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new TypeError('Failed to fetch')
      }),
    )

    renderProvider()

    await waitFor(() => expect(state()).toBe('anonymous|'))
  })

  it('login envia e-mail e senha e guarda o usuário só em memória', async () => {
    const storage = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() }
    vi.stubGlobal('localStorage', storage)
    vi.stubGlobal('sessionStorage', storage)
    const fetchMock = stubApi({
      'GET /api/auth/me': unauthenticated,
      'POST /api/auth/login': () => json({ data: { user } }),
    })
    renderProvider()
    await waitFor(() => expect(state()).toBe('anonymous|'))

    await act(() => latest.auth.login({ email: 'maria@example.com', password: 'uma senha longa' }))

    expect(state()).toBe('authenticated|Maria Souza')
    const [, options] = fetchMock.mock.calls.at(-1)
    // Sem "Lembre de mim", o pedido vai com remember: false (sessão até fechar o navegador).
    expect(JSON.parse(options.body)).toEqual({
      email: 'maria@example.com',
      password: 'uma senha longa',
      remember: false,
    })
    expect(storage.setItem).not.toHaveBeenCalled()
  })

  it('login com senha errada lança o erro e continua anônimo', async () => {
    stubApi({
      'GET /api/auth/me': unauthenticated,
      'POST /api/auth/login': () =>
        json({ error: { code: 'INVALID_CREDENTIALS', message: 'E-mail ou senha incorretos.' } }, 401),
    })
    renderProvider()
    await waitFor(() => expect(state()).toBe('anonymous|'))

    await expect(act(() => latest.auth.login({ email: 'a@b.com', password: 'x' }))).rejects.toMatchObject({
      status: 401,
      code: 'INVALID_CREDENTIALS',
    })

    expect(state()).toBe('anonymous|')
  })

  it('logout envia POST com corpo {} e volta a anônimo', async () => {
    const fetchMock = stubApi({
      'GET /api/auth/me': () => json({ data: { user } }),
      'POST /api/auth/logout': () => new Response(null, { status: 204 }),
    })
    renderProvider()
    await waitFor(() => expect(state()).toBe('authenticated|Maria Souza'))

    await act(() => latest.auth.logout())

    expect(state()).toBe('anonymous|')
    const [path, options] = fetchMock.mock.calls.at(-1)
    expect(path).toBe('/api/auth/logout')
    expect(options.method).toBe('POST')
    expect(options.body).toBe('{}')
  })

  it('updateUser troca os dados do usuário autenticado', async () => {
    stubApi({ 'GET /api/auth/me': () => json({ data: { user } }) })
    renderProvider()
    await waitFor(() => expect(state()).toBe('authenticated|Maria Souza'))

    act(() => latest.auth.updateUser({ ...user, name: 'Maria Silva' }))

    expect(state()).toBe('authenticated|Maria Silva')
  })

  it('updateUser não cria sessão para quem não está autenticado', async () => {
    stubApi({ 'GET /api/auth/me': unauthenticated })
    renderProvider()
    await waitFor(() => expect(state()).toBe('anonymous|'))

    act(() => latest.auth.updateUser(user))

    expect(state()).toBe('anonymous|')
  })

  it('expireSession encerra a sessão local sem chamar a API', async () => {
    const fetchMock = stubApi({ 'GET /api/auth/me': () => json({ data: { user } }) })
    renderProvider()
    await waitFor(() => expect(state()).toBe('authenticated|Maria Souza'))

    act(() => latest.auth.expireSession())

    expect(state()).toBe('anonymous|')
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  describe('corrida com o /me inicial', () => {
    // Controla a resposta do /me para entregá-la depois de outras ações.
    function pendingMe() {
      let respond
      const response = new Promise((resolve) => {
        respond = resolve
      })
      return { handler: () => response, respond }
    }

    it('um /me tardio com 401 não derruba um login que já concluiu', async () => {
      const me = pendingMe()
      stubApi({
        'GET /api/auth/me': me.handler,
        'POST /api/auth/login': () => json({ data: { user } }),
      })
      renderProvider()
      expect(state()).toBe('loading|')

      await act(() => latest.auth.login({ email: 'maria@example.com', password: 'uma senha longa' }))
      expect(state()).toBe('authenticated|Maria Souza')

      await act(async () => me.respond(unauthenticated()))

      expect(state()).toBe('authenticated|Maria Souza')
    })

    it('um /me tardio com 200 não reautentica depois de um logout', async () => {
      const me = pendingMe()
      stubApi({
        'GET /api/auth/me': me.handler,
        'POST /api/auth/logout': () => new Response(null, { status: 204 }),
      })
      renderProvider()

      await act(() => latest.auth.logout())
      expect(state()).toBe('anonymous|')

      await act(async () => me.respond(json({ data: { user } })))

      expect(state()).toBe('anonymous|')
    })

    it('login recusado com o /me ainda pendente deixa a sessão anônima, não carregando', async () => {
      const me = pendingMe()
      stubApi({
        'GET /api/auth/me': me.handler,
        'POST /api/auth/login': () =>
          json({ error: { code: 'INVALID_CREDENTIALS', message: 'E-mail ou senha incorretos.' } }, 401),
      })
      renderProvider()

      let failure
      await act(async () => {
        failure = await latest.auth.login({ email: 'a@b.com', password: 'x' }).catch((error) => error)
      })

      expect(failure.code).toBe('INVALID_CREDENTIALS')
      expect(state()).toBe('anonymous|')
    })

    it('o login aborta o /me que ainda está pendente', async () => {
      let meSignal
      const fetchMock = vi.fn(async (path, options = {}) => {
        if (path === '/api/auth/me') {
          meSignal = options.signal
          return new Promise(() => {})
        }
        return path === '/api/auth/login' ? json({ data: { user } }) : new Response(null, { status: 204 })
      })
      vi.stubGlobal('fetch', fetchMock)
      renderProvider()
      expect(meSignal.aborted).toBe(false)

      await act(() => latest.auth.login({ email: 'a@b.com', password: 'x' }))

      expect(meSignal.aborted).toBe(true)
    })
  })

  it('logout roda afterConfirm depois da confirmação do servidor e antes de limpar a sessão', async () => {
    stubApi({
      'GET /api/auth/me': () => json({ data: { user } }),
      'POST /api/auth/logout': () => new Response(null, { status: 204 }),
    })
    renderProvider()
    await waitFor(() => expect(state()).toBe('authenticated|Maria Souza'))
    let stateDuringCallback
    const afterConfirm = vi.fn(async () => {
      stateDuringCallback = state()
    })

    await act(() => latest.auth.logout({ afterConfirm }))

    expect(afterConfirm).toHaveBeenCalledTimes(1)
    expect(stateDuringCallback).toBe('authenticated|Maria Souza')
    expect(state()).toBe('anonymous|')
  })

  it('logout que falha não chama afterConfirm', async () => {
    let calls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        calls += 1
        if (calls === 1) {
          return json({ data: { user } })
        }
        throw new TypeError('Failed to fetch')
      }),
    )
    renderProvider()
    await waitFor(() => expect(state()).toBe('authenticated|Maria Souza'))
    const afterConfirm = vi.fn()

    await expect(act(() => latest.auth.logout({ afterConfirm }))).rejects.toMatchObject({
      code: 'NETWORK_ERROR',
    })

    expect(afterConfirm).not.toHaveBeenCalled()
  })

  it('logout que falha por rede mantém a sessão e lança o erro', async () => {
    let calls = 0
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        calls += 1
        if (calls === 1) {
          return json({ data: { user } })
        }
        throw new TypeError('Failed to fetch')
      }),
    )
    renderProvider()
    await waitFor(() => expect(state()).toBe('authenticated|Maria Souza'))

    await expect(act(() => latest.auth.logout())).rejects.toMatchObject({ code: 'NETWORK_ERROR' })

    expect(state()).toBe('authenticated|Maria Souza')
  })
})

describe('useAuth', () => {
  it('exige o AuthProvider', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {})

    expect(() => render(<Probe />)).toThrow(/AuthProvider/)

    consoleError.mockRestore()
  })
})
