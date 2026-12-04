// @vitest-environment jsdom
import { act, cleanup, configure, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { routeConfig } from '../routes/routeConfig.jsx'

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

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(JSON.stringify({ error: { code: 'UNAUTHENTICATED', message: 'Faça login.' } }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
    ),
  )
})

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

const main = () => document.getElementById('conteudo')

describe('SiteLayout: foco depois da navegação', () => {
  it('na primeira carga não rouba o foco', async () => {
    await renderAt('/entrar')

    expect(document.activeElement).toBe(document.body)
  })

  it('ao mudar de página, leva o foco para o conteúdo principal', async () => {
    const router = await renderAt('/entrar')
    const link = screen.getByRole('link', { name: 'Criar conta' })
    link.focus()

    await act(() => router.navigate('/cadastro'))
    await screen.findByLabelText('Nome completo')

    expect(document.activeElement).toBe(main())
  })

  it('não move o foco quando só muda a consulta da mesma página', async () => {
    const router = await renderAt('/entrar')
    const email = screen.getByLabelText('E-mail')
    email.focus()

    await act(() => router.navigate('/entrar?retorno=%2Fminha-conta'))

    expect(document.activeElement).toBe(email)
  })

  it('ao ir para uma âncora de outra página, o foco vai para a seção, não para o conteúdo', async () => {
    const router = await renderAt('/entrar')

    await act(() => router.navigate('/#contato'))
    await screen.findAllByRole('heading', { level: 1 })

    expect(document.activeElement).toBe(document.getElementById('contato'))
  })
})

describe('SiteLayout: rolagem ao trocar de página', () => {
  const root = () => document.documentElement

  // Registra o `scroll-behavior` do <html> no instante de cada rolagem da página.
  function recordScrollBehavior() {
    const seen = []
    window.scrollTo.mockClear()
    window.scrollTo.mockImplementation(() => seen.push(root().style.scrollBehavior))

    return seen
  }

  it('ao mudar de página, a rolagem ao topo é instantânea, sem o smooth do CSS', async () => {
    const router = await renderAt('/entrar')
    const seen = recordScrollBehavior()

    await act(() => router.navigate('/cadastro'))
    await screen.findByLabelText('Nome completo')

    expect(seen.length).toBeGreaterThan(0)
    expect(seen.every((behavior) => behavior === 'auto')).toBe(true)
  })

  it('devolve o comportamento do CSS depois da rolagem, para as âncoras da página', async () => {
    const router = await renderAt('/entrar')

    await act(() => router.navigate('/cadastro'))
    await screen.findByLabelText('Nome completo')

    expect(root().style.scrollBehavior).toBe('')
  })

  it('na mesma página (só a consulta ou a âncora muda), a rolagem segue o CSS', async () => {
    const router = await renderAt('/entrar')
    const seen = recordScrollBehavior()

    await act(() => router.navigate('/entrar?retorno=%2Fminha-conta'))
    await act(() => router.navigate('/entrar?retorno=%2Fminha-conta#nao-existe'))

    expect(seen.length).toBeGreaterThan(0)
    expect(seen.every((behavior) => behavior === '')).toBe(true)
  })

  it('o voltar do navegador entre páginas também rola na hora', async () => {
    const router = await renderAt('/entrar')
    await act(() => router.navigate('/cadastro'))
    await screen.findByLabelText('Nome completo')
    const seen = recordScrollBehavior()

    await act(() => router.navigate(-1))
    await screen.findByLabelText('E-mail')

    expect(seen.length).toBeGreaterThan(0)
    expect(seen.every((behavior) => behavior === 'auto')).toBe(true)
  })
})
