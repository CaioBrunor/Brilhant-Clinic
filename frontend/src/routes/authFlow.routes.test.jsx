// @vitest-environment jsdom
import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { routeConfig } from './routeConfig.jsx'

configure({ asyncUtilTimeout: 5000 })

beforeAll(() => {
  window.scrollTo = vi.fn()
  window.matchMedia = vi.fn(() => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, vi.fn()], updateServiceWorker: vi.fn() }),
}))

const user = { id: 1, name: 'Maria Souza', email: 'maria@example.com', phone: '+5583988081231' }
const NEUTRAL_NOTICE = 'Se os dados forem válidos, sua conta foi criada. Entre para continuar.'

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

// Quem está logado muda ao longo do fluxo: começa anônimo e passa a autenticado após o login.
let signedIn
function stubApi() {
  const handlers = {
    'GET /api/auth/me': () =>
      signedIn
        ? json({ data: { user } })
        : json({ error: { code: 'UNAUTHENTICATED', message: 'Faça login.' } }, 401),
    'POST /api/auth/register': () => json({ data: { message: NEUTRAL_NOTICE } }, 202),
    'POST /api/auth/login': () => {
      signedIn = true
      return json({ data: { user } })
    },
    'GET /api/services': () => json({ data: { services: [] } }),
    'GET /api/professionals': () => json({ data: { professionals: [] } }),
    'GET /api/availability/days': () => json({ data: { timeZone: 'America/Fortaleza', days: [] } }),
  }
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path, options = {}) => {
      const key = `${options.method ?? 'GET'} ${path.split('?')[0]}`
      if (!handlers[key]) {
        throw new Error(`Chamada inesperada: ${key}`)
      }
      return handlers[key]()
    }),
  )
}

function renderApp(path) {
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const click = (element) => act(async () => fireEvent.click(element))

beforeEach(() => {
  signedIn = false
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true)
  stubApi()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('login obrigatório para agendar: o destino sobrevive ao desvio pelo cadastro', () => {
  it('/agendar sem sessão -> login -> criar conta -> cadastro -> login -> /agendar', async () => {
    const router = renderApp('/agendar')

    // 1. Sem sessão, /agendar leva ao login guardando o retorno.
    expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeTruthy()
    expect(router.state.location.search).toBe('?retorno=%2Fagendar')

    // 2. "Criar conta" leva o retorno junto.
    const createAccount = screen.getByRole('link', { name: 'Criar conta' })
    expect(createAccount.getAttribute('href')).toBe('/cadastro?retorno=%2Fagendar')
    await click(createAccount)

    // 3. No cadastro, "Entrar" também mantém o retorno.
    expect(await screen.findByRole('heading', { level: 1, name: 'Criar conta' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Entrar' }).getAttribute('href')).toBe(
      '/entrar?retorno=%2Fagendar',
    )
    type('Nome completo', 'Maria Souza')
    type('E-mail', 'maria@example.com')
    type('Telefone (WhatsApp)', '(83) 98808-1231')
    type('Senha', 'uma senha bem longa')
    await click(screen.getAllByRole('button', { name: 'Criar conta' }).at(-1))

    // 4. Depois do cadastro (sem login automático), volta ao login com o retorno, o e-mail e o aviso.
    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'))
    expect(router.state.location.search).toBe('?retorno=%2Fagendar')
    expect((await screen.findByLabelText('E-mail')).value).toBe('maria@example.com')
    expect(screen.getByText(NEUTRAL_NOTICE)).toBeTruthy()

    // 5. Ao entrar, cai em /agendar.
    type('Senha', 'uma senha bem longa')
    await click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Agendar consulta' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/agendar')
  })

  it.each([['//evil.com'], ['https://evil.com'], ['/\\evil.com']])(
    'retorno inseguro %s não vai para o link "Criar conta"',
    async (retorno) => {
      renderApp(`/entrar?retorno=${encodeURIComponent(retorno)}`)

      const link = await screen.findByRole('link', { name: 'Criar conta' })

      expect(link.getAttribute('href')).toBe('/cadastro')
    },
  )

  it('no cadastro, retorno inseguro é ignorado e o login volta sem retorno', async () => {
    renderApp(`/cadastro?retorno=${encodeURIComponent('//evil.com')}`)

    const link = await screen.findByRole('link', { name: 'Entrar' })

    expect(link.getAttribute('href')).toBe('/entrar')
  })

  it('quem já está logado e abre /cadastro?retorno=/agendar vai para /agendar', async () => {
    signedIn = true
    const router = renderApp('/cadastro?retorno=%2Fagendar')

    expect(await screen.findByRole('heading', { level: 1, name: 'Agendar consulta' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/agendar')
  })

  it('quem já está logado e abre /cadastro sem retorno vai para a área do paciente', async () => {
    signedIn = true
    const router = renderApp('/cadastro')

    expect(await screen.findByRole('heading', { level: 1, name: 'Minha agenda' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/minha-conta')
  })
})

describe('foco depois de entrar (QA 12.3, M-4)', () => {
  it('Entrar -> área do paciente: o foco vai ao conteúdo principal, não fica no <body>', async () => {
    const router = renderApp('/entrar')
    await screen.findByRole('heading', { level: 1, name: 'Entrar' })
    type('E-mail', 'maria@example.com')
    type('Senha', 'uma senha bem longa')
    const submit = screen.getByRole('button', { name: 'Entrar' })
    submit.focus()

    await click(submit)

    expect(await screen.findByRole('heading', { level: 1, name: 'Minha agenda' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/minha-conta')
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('main')))
  })

  it('Entrar com retorno (/agendar): o foco também vai ao conteúdo principal', async () => {
    renderApp('/entrar?retorno=%2Fagendar')
    await screen.findByRole('heading', { level: 1, name: 'Entrar' })
    type('E-mail', 'maria@example.com')
    type('Senha', 'uma senha bem longa')
    const submit = screen.getByRole('button', { name: 'Entrar' })
    submit.focus()

    await click(submit)

    expect(await screen.findByRole('heading', { level: 1, name: 'Agendar consulta' })).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('main')))
  })
})
