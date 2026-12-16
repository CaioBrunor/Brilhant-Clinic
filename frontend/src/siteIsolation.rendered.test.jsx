// @vitest-environment jsdom
import { cleanup, configure, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { routeConfig } from './routes/routeConfig.jsx'

/*
 * O site do paciente não aponta para o painel (docs/painel-administrativo.md, seção 10): o
 * `siteIsolation.test.js` confere o texto dos arquivos; este confere o que a pessoa de fato recebe,
 * as páginas já montadas (links, formulários e textos) e as rotas do próprio site.
 */
configure({ asyncUtilTimeout: 5000 })

beforeAll(() => {
  window.scrollTo = vi.fn()
  window.matchMedia = vi.fn(() => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  Element.prototype.scrollIntoView = vi.fn()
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

const USER = { id: 1, name: 'Maria Souza', email: 'maria@example.com', phone: '+5583988081231' }

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

let fetchMock

// `signedIn` troca só a resposta de /api/auth/me; as demais listas vêm vazias (dados fictícios).
function stubFetch({ signedIn }) {
  fetchMock = vi.fn(async (path) => {
    const pathname = String(path).split('?')[0]

    if (pathname === '/api/auth/me') {
      return signedIn
        ? json({ data: { user: USER } })
        : json({ error: { code: 'UNAUTHENTICATED', message: 'Faça login.' } }, 401)
    }

    return json({
      data: { appointments: [], nextCursor: null, appointment: null, services: [], professionals: [], days: [], slots: [] },
    })
  })
  vi.stubGlobal('fetch', fetchMock)
}

beforeEach(() => stubFetch({ signedIn: false }))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

async function renderAt(path) {
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  await screen.findByRole('heading', { level: 1 })
  return router
}

// O endereço aponta para o painel se o caminho tem um segmento de painel/admin ou se o servidor (ou a
// porta do painel em desenvolvimento) é o dele.
const PANEL_SEGMENTS = ['admin', 'painel', 'administrativo', 'painel-administrativo']

function pointsToPanel(href) {
  const url = new URL(href, 'https://site.test')
  const segments = url.pathname.toLowerCase().split('/').filter(Boolean)

  return (
    segments.some((segment) => PANEL_SEGMENTS.includes(segment)) ||
    /^(admin|painel)\./i.test(url.hostname) ||
    url.port === '5174'
  )
}

const PANEL_TEXT = /painel administrativo|painel da equipe|área (administrativa|da equipe)|administrador|\badmin\b|recepcionista/i

describe('pointsToPanel (o teste enxerga o que procura)', () => {
  it.each(['/admin', '/admin/agenda', '/painel', '/Painel/entrar', 'http://localhost:5174/entrar', 'https://admin.brilhant.test/', '/api/admin/auth/me'])(
    'reconhece %s como painel',
    (href) => {
      expect(pointsToPanel(href)).toBe(true)
    },
  )

  it.each(['/', '/#contato', '/entrar', '/procedimentos/botox', 'https://wa.me/5583988081231?text=Ol%C3%A1', 'https://www.google.com/maps/dir/?api=1'])(
    'não reconhece %s',
    (href) => {
      expect(pointsToPanel(href)).toBe(false)
    },
  )
})

describe('nenhuma página do site leva ao painel', () => {
  it.each([
    ['página inicial (cabeçalho, seções e rodapé)', '/', false],
    ['entrar', '/entrar', false],
    ['cadastro', '/cadastro', false],
    ['recuperar a senha', '/recuperar-senha', false],
    ['um procedimento', '/procedimentos/botox', false],
    ['página que não existe', '/endereco-inexistente', false],
    ['minha agenda (com sessão)', '/minha-conta', true],
    ['histórico (com sessão)', '/minha-conta/historico', true],
    ['perfil (com sessão)', '/minha-conta/perfil', true],
    ['a clínica (com sessão)', '/minha-conta/clinica', true],
  ])('%s: links, formulários e textos', async (_label, path, signedIn) => {
    stubFetch({ signedIn })
    await renderAt(path)

    const links = [...document.querySelectorAll('a[href], area[href], form[action]')].map(
      (element) => element.getAttribute('href') ?? element.getAttribute('action'),
    )

    expect(links.length).toBeGreaterThan(0)
    expect(links.filter(pointsToPanel)).toEqual([])
    expect(document.body.textContent).not.toMatch(PANEL_TEXT)
  })

  it('nenhuma página chama a API do painel', async () => {
    stubFetch({ signedIn: true })
    await renderAt('/minha-conta')

    expect(fetchMock.mock.calls.map(([path]) => String(path)).filter((path) => /\/api\/admin/i.test(path))).toEqual([])
  })
})

describe('o site não tem rota para o painel', () => {
  it.each(['/admin', '/admin/agenda', '/painel', '/painel/entrar', '/entrar-admin', '/primeiro-acesso', '/equipe'])(
    '%s é "Página não encontrada"',
    async (path) => {
      await renderAt(path)

      expect(screen.getByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeTruthy()
      expect(screen.queryByLabelText(/Código/)).toBeNull()
    },
  )
})
