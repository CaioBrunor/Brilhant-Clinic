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
