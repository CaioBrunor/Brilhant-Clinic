// @vitest-environment jsdom
import { useEffect } from 'react'
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiRequest } from '../services/apiClient.js'
import { apiError, json, loginSummary, noContent, OWNER, RECEPTION, sessionFor, stubApi } from '../test/api.js'
import { replaceLocation } from '../utils/navigation.js'
import { StaffAuthProvider } from './StaffAuthContext.jsx'
import { useStaffAuth } from './useStaffAuth.js'

vi.mock('../utils/navigation.js', async (importOriginal) => ({
  ...(await importOriginal()),
  replaceLocation: vi.fn(),
}))

// Atualizado por um efeito do Probe, depois de cada renderização. Quem lê `auth` espera por `auth`
// (e não pelo texto na tela, que aparece um instante antes): senão leria o valor da renderização anterior.
let auth

function Probe() {
  const value = useStaffAuth()

  // O teste lê o contexto de fora: atualizado depois de cada renderização.
  useEffect(() => {
    auth = value
  })

  return (
    <div>
      <p data-testid="status">{value.status}</p>
      {value.status === 'authenticated' && <p data-testid="private">dados privados de {value.staff.name}</p>}
    </div>
  )
}

const renderProvider = () =>
  render(
    <StaffAuthProvider>
      <Probe />
    </StaffAuthProvider>,
  )

const status = () => screen.getByTestId('status').textContent

beforeEach(() => {
  vi.mocked(replaceLocation).mockClear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('StaffAuthProvider: abrir o app', () => {
  it('restaura a sessão pelo /me, com a pessoa e as permissões', async () => {
    stubApi({ 'GET /api/admin/auth/me': () => json({ data: sessionFor(RECEPTION) }) })
    renderProvider()

    expect(status()).toBe('loading')
    await waitFor(() => expect(auth?.status).toBe('authenticated'))
    expect(auth.staff).toEqual(RECEPTION)
    expect(auth.permissions).toContain('agenda.view')
    expect(auth.permissions).not.toContain('finance.view')
    expect(auth.welcome).toBeNull()
  })

  it('sem sessão (401), fica anônimo e não trata como sessão encerrada', async () => {
    stubApi({ 'GET /api/admin/auth/me': () => apiError(401, 'UNAUTHENTICATED') })
    renderProvider()

    await waitFor(() => expect(auth?.status).toBe('anonymous'))
    expect(replaceLocation).not.toHaveBeenCalled()
  })

  it('servidor inacessível: fica "indisponível" e tenta de novo a pedido', async () => {
    let up = false
    stubApi({
      'GET /api/admin/auth/me': () =>
        up ? json({ data: sessionFor(OWNER) }) : new Response('x', { status: 502 }),
    })
    renderProvider()

    await waitFor(() => expect(auth?.status).toBe('unavailable'))
    up = true
    act(() => auth.retry())
    await waitFor(() => expect(auth?.status).toBe('authenticated'))
  })

  it('429 ao conferir a sessão: fica "indisponível" e guarda a falha, com o Retry-After, para a tela dizer quanto esperar', async () => {
    stubApi({
      'GET /api/admin/auth/me': () => apiError(429, 'TOO_MANY_REQUESTS', 'Limite.', { 'Retry-After': '445' }),
    })
    renderProvider()

    await waitFor(() => expect(auth?.status).toBe('unavailable'))
    expect(auth.failure.status).toBe(429)
    expect(auth.failure.retryAfter).toBe(445)
  })

  it('não usa localStorage nem sessionStorage', async () => {
    const storage = { getItem: vi.fn(), setItem: vi.fn(), removeItem: vi.fn() }
    vi.stubGlobal('localStorage', storage)
    vi.stubGlobal('sessionStorage', storage)
    stubApi({ 'GET /api/admin/auth/me': () => json({ data: sessionFor(OWNER) }) })
    renderProvider()

    await waitFor(() => expect(auth?.status).toBe('authenticated'))
    expect(storage.getItem).not.toHaveBeenCalled()
    expect(storage.setItem).not.toHaveBeenCalled()
  })
})

describe('StaffAuthProvider: foto de perfil', () => {
  it('troca a versão da foto na sessão sem recarregar, mantendo o resto da pessoa', async () => {
    stubApi({ 'GET /api/admin/auth/me': () => json({ data: sessionFor({ ...OWNER, photoVersion: 'v1' }) }) })
    renderProvider()
    await waitFor(() => expect(auth?.status).toBe('authenticated'))
    expect(auth.staff.photoVersion).toBe('v1')

    act(() => auth.updatePhotoVersion('v2'))
    await waitFor(() => expect(auth.staff.photoVersion).toBe('v2'))
    expect(auth.staff.name).toBe(OWNER.name)
    expect(auth.permissions).toContain('finance.view')

    act(() => auth.updatePhotoVersion(null))
    await waitFor(() => expect(auth.staff.photoVersion).toBeNull())
  })
})

describe('StaffAuthProvider: entrar', () => {
  const credentials = { email: 'brunna@clinica.test', password: 'segredo-longo', code: '123456' }

  it('envia os três fatores, busca as permissões no /me e guarda o resumo da entrada', async () => {
    let loggedIn = false
    const api = stubApi({
      'GET /api/admin/auth/me': () =>
        loggedIn ? json({ data: sessionFor(OWNER) }) : apiError(401, 'UNAUTHENTICATED'),
      'POST /api/admin/auth/login': () => {
        loggedIn = true
        return json({
          data: loginSummary({ failedLoginsSinceLastLogin: 2, usedRecoveryCode: true, recoveryCodesRemaining: 4 }),
        })
      },
    })
    renderProvider()
    await waitFor(() => expect(auth?.status).toBe('anonymous'))

    await act(() => auth.login(credentials))

    expect(api.callsTo('POST /api/admin/auth/login')[0][1].body).toBe(JSON.stringify(credentials))
    expect(status()).toBe('authenticated')
    expect(auth.permissions).toContain('finance.view')
    expect(auth.welcome).toEqual({
      previousLoginAt: '2026-11-23T21:40:00.000Z',
      failedLoginsSinceLastLogin: 2,
      usedRecoveryCode: true,
      recoveryCodesRemaining: 4,
    })
    expect(auth.signedInWithRecoveryCode).toBe(true)
  })

  it('o aviso da entrada some ao ser dispensado, mas o fato de ter usado código de recuperação fica', async () => {
    stubApi({
      'POST /api/admin/auth/login': () => json({ data: loginSummary({ usedRecoveryCode: true, recoveryCodesRemaining: 4 }) }),
      'GET /api/admin/auth/me': () => json({ data: sessionFor(OWNER) }),
    })
    renderProvider()
    await act(() => auth.login(credentials))

    act(() => auth.dismissWelcome())

    expect(auth.welcome).toBeNull()
    expect(auth.signedInWithRecoveryCode).toBe(true)
  })

  it('credenciais erradas: o erro chega à tela e a sessão continua anônima', async () => {
    stubApi({
      'GET /api/admin/auth/me': () => new Promise(() => {}),
      'POST /api/admin/auth/login': () => apiError(401, 'INVALID_CREDENTIALS'),
    })
    renderProvider()

    await act(async () => {
      await expect(auth.login(credentials)).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' })
    })

    expect(status()).toBe('anonymous')
  })
})

describe('StaffAuthProvider: sair e sessão encerrada', () => {
  async function renderAuthenticated(extraRoutes = {}) {
    const api = stubApi({
      'GET /api/admin/auth/me': () => json({ data: sessionFor(OWNER) }),
      ...extraRoutes,
    })
    renderProvider()
    await waitFor(() => expect(auth?.status).toBe('authenticated'))
    return api
  }

  it('sair: depois da confirmação do servidor, a tela é desmontada ANTES de ir para Entrar', async () => {
    await renderAuthenticated({ 'POST /api/admin/auth/logout': () => noContent() })
    let privateVisibleWhenLeaving = null
    vi.mocked(replaceLocation).mockImplementation(() => {
      privateVisibleWhenLeaving = screen.queryByTestId('private') !== null
    })

    await act(() => auth.logout())

    expect(replaceLocation).toHaveBeenCalledWith('/entrar')
    expect(privateVisibleWhenLeaving).toBe(false)
    expect(screen.queryByTestId('status')).toBeNull()
  })

  it('sair sem conexão: a sessão continua e o erro chega à tela', async () => {
    await renderAuthenticated({
      'POST /api/admin/auth/logout': () => {
        throw new TypeError('Failed to fetch')
      },
    })

    await act(async () => {
      await expect(auth.logout()).rejects.toMatchObject({ code: 'NETWORK_ERROR' })
    })

    expect(status()).toBe('authenticated')
    expect(replaceLocation).not.toHaveBeenCalled()
  })

  it('401 no meio do uso: limpa tudo, desmonta e leva a Entrar com o aviso de sessão encerrada', async () => {
    await renderAuthenticated({ 'GET /api/admin/appointments': () => apiError(401, 'UNAUTHENTICATED') })
    let privateVisibleWhenLeaving = null
    vi.mocked(replaceLocation).mockImplementation(() => {
      privateVisibleWhenLeaving = screen.queryByTestId('private') !== null
    })

    await act(async () => {
      await expect(apiRequest('/api/admin/appointments')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })
    })

    expect(replaceLocation).toHaveBeenCalledTimes(1)
    expect(replaceLocation).toHaveBeenCalledWith('/entrar?motivo=sessao')
    expect(privateVisibleWhenLeaving).toBe(false)
  })

  it('vários 401 seguidos levam a Entrar uma vez só', async () => {
    await renderAuthenticated({ 'GET /api/admin/appointments': () => apiError(401, 'UNAUTHENTICATED') })

    await act(async () => {
      await Promise.allSettled([apiRequest('/api/admin/appointments'), apiRequest('/api/admin/appointments')])
    })

    expect(replaceLocation).toHaveBeenCalledTimes(1)
  })
})

describe('StaffAuthProvider: botão voltar (bfcache)', () => {
  it('ao restaurar a página do cache, esvazia a interface e só então reconfere a sessão', async () => {
    let sessionValid = true
    let checks = 0
    let privateVisibleDuringRecheck = null
    stubApi({
      'GET /api/admin/auth/me': () => {
        checks += 1
        if (checks === 2) {
          privateVisibleDuringRecheck = screen.queryByTestId('private') !== null
        }
        return sessionValid ? json({ data: sessionFor(OWNER) }) : apiError(401, 'UNAUTHENTICATED')
      },
    })
    renderProvider()
    await waitFor(() => expect(auth?.status).toBe('authenticated'))

    sessionValid = false
    await act(async () => {
      window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }))
    })

    await waitFor(() => expect(auth?.status).toBe('anonymous'))
    expect(checks).toBe(2)
    expect(privateVisibleDuringRecheck).toBe(false)
  })

  it('pageshow comum (sem cache) não refaz a verificação', async () => {
    const api = stubApi({ 'GET /api/admin/auth/me': () => json({ data: sessionFor(OWNER) }) })
    renderProvider()
    await waitFor(() => expect(auth?.status).toBe('authenticated'))

    await act(async () => {
      window.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: false }))
    })

    expect(api.callsTo('GET /api/admin/auth/me')).toHaveLength(1)
  })
})

describe('StaffAuthProvider: permissões que mudam (docs/painel-administrativo.md, 17.2)', () => {
  const WITH_STOCK = sessionFor(RECEPTION).permissions
  const WITHOUT_STOCK = WITH_STOCK.filter((permission) => permission !== 'stock.manage')

  async function renderReception(initial = WITH_STOCK) {
    let current = initial
    const api = stubApi({
      'GET /api/admin/auth/me': () => json({ data: { staff: RECEPTION, permissions: current } }),
      'GET /api/admin/stock/items': () => apiError(403, 'FORBIDDEN'),
      'POST /api/admin/appointments': () => apiError(403, 'FORBIDDEN_ORIGIN'),
    })
    renderProvider()
    await waitFor(() => expect(auth?.status).toBe('authenticated'))

    return { api, change: (next) => (current = next) }
  }

  const showTab = (state) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, value: state })
    document.dispatchEvent(new Event('visibilitychange'))
  }

  afterEach(() => showTab('visible'))

  it('usa a lista efetiva do /me: o que não foi liberado não está na lista', async () => {
    await renderReception(WITHOUT_STOCK)

    expect(auth.permissions).not.toContain('stock.manage')
    expect(auth.permissions).toContain('agenda.view')
  })

  it('um 403 de permissão em qualquer chamada relê o /me e o menu acompanha', async () => {
    const { api, change } = await renderReception()
    change(WITHOUT_STOCK)

    await act(async () => {
      await expect(apiRequest('/api/admin/stock/items')).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' })
    })

    await waitFor(() => expect(auth.permissions).not.toContain('stock.manage'))
    expect(api.callsTo('GET /api/admin/auth/me')).toHaveLength(2)
  })

  it('o 403 de origem recusada não é falta de permissão: não relê o /me', async () => {
    const { api } = await renderReception()

    await act(async () => {
      await expect(apiRequest('/api/admin/appointments', { method: 'POST', body: {} })).rejects.toMatchObject({
        code: 'FORBIDDEN_ORIGIN',
      })
    })

    expect(api.callsTo('GET /api/admin/auth/me')).toHaveLength(1)
  })

  it('vários 403 ao mesmo tempo releem o /me uma vez só', async () => {
    const { api } = await renderReception()

    await act(async () => {
      await Promise.allSettled([apiRequest('/api/admin/stock/items'), apiRequest('/api/admin/stock/items')])
    })

    await waitFor(() => expect(api.callsTo('GET /api/admin/auth/me')).toHaveLength(2))
  })

  it('ao voltar para a aba, relê o /me; ao sair dela, não', async () => {
    const { api, change } = await renderReception()
    change(WITHOUT_STOCK)

    act(() => showTab('hidden'))
    expect(api.callsTo('GET /api/admin/auth/me')).toHaveLength(1)

    act(() => showTab('visible'))
    await waitFor(() => expect(auth.permissions).not.toContain('stock.manage'))
    expect(api.callsTo('GET /api/admin/auth/me')).toHaveLength(2)
  })

  it('lista igual: a mesma referência (nada se redesenha à toa)', async () => {
    const { api } = await renderReception()
    const before = auth.permissions

    act(() => showTab('visible'))
    await waitFor(() => expect(api.callsTo('GET /api/admin/auth/me')).toHaveLength(2))

    expect(auth.permissions).toBe(before)
  })

  it('sessão vencida na releitura (401): encerra a sessão como qualquer 401', async () => {
    let valid = true
    stubApi({
      'GET /api/admin/auth/me': () => (valid ? json({ data: sessionFor(RECEPTION) }) : apiError(401, 'UNAUTHENTICATED')),
    })
    renderProvider()
    await waitFor(() => expect(auth?.status).toBe('authenticated'))

    valid = false
    await act(async () => showTab('visible'))

    await waitFor(() => expect(replaceLocation).toHaveBeenCalledWith('/entrar?motivo=sessao'))
  })

  it('falha de rede na releitura: mantém a lista que já tinha', async () => {
    let offline = false
    stubApi({
      'GET /api/admin/auth/me': () => {
        if (offline) {
          throw new TypeError('Failed to fetch')
        }
        return json({ data: sessionFor(RECEPTION) })
      },
    })
    renderProvider()
    await waitFor(() => expect(auth?.status).toBe('authenticated'))
    const before = auth.permissions

    offline = true
    await act(async () => showTab('visible'))

    expect(status()).toBe('authenticated')
    expect(auth.permissions).toBe(before)
  })
})

describe('StaffAuthProvider: releitura sem sessão', () => {
  it('sem sessão (anônimo), voltar para a aba não chama o /me de novo', async () => {
    const api = stubApi({ 'GET /api/admin/auth/me': () => apiError(401, 'UNAUTHENTICATED') })
    renderProvider()
    await waitFor(() => expect(auth?.status).toBe('anonymous'))

    await act(async () => document.dispatchEvent(new Event('visibilitychange')))

    expect(api.callsTo('GET /api/admin/auth/me')).toHaveLength(1)
  })
})
