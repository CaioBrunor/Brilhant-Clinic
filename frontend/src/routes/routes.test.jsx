// @vitest-environment jsdom
import { cleanup, configure, fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { routeConfig } from './routeConfig.jsx'

// As páginas entram sob demanda (lazy): com a máquina ocupada, a primeira importação de cada
// uma pode passar de 1 s, o tempo padrão de espera do findBy.
configure({ asyncUtilTimeout: 5000 })

beforeAll(() => {
  // APIs de navegador que o jsdom não implementa.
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

// O módulo virtual do vite-plugin-pwa só existe no build.
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, vi.fn()], updateServiceWorker: vi.fn() }),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

// A sessão é restaurada pelo /api/auth/me ao abrir o app; aqui ninguém está logado.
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

function renderAt(path) {
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] })

  render(<RouterProvider router={router} />)

  return router
}

describe('rotas públicas', () => {
  it('mostra a página inicial em "/"', async () => {
    renderAt('/')

    expect(await screen.findByRole('heading', { level: 1 })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Brilhant Clinic, página inicial' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Pular para o conteúdo' })).toBeTruthy()
    expect(document.title).toBe(
      'Brilhant Clinic | Odontologia e harmonização facial em Campina Grande',
    )
  })

  it('sem sessão, /agendar leva ao login e guarda o caminho de volta', async () => {
    const router = renderAt('/agendar')

    expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/entrar')
    expect(router.state.location.search).toBe('?retorno=%2Fagendar')
  })

  it('avisa quando o endereço não existe', async () => {
    renderAt('/endereco-inexistente')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Página não encontrada' }),
    ).toBeTruthy()
  })

  it('abre a página de um procedimento em "/procedimentos/<slug>", sem exigir login', async () => {
    renderAt('/procedimentos/facetas')

    expect(await screen.findByRole('heading', { level: 1, name: 'Facetas' })).toBeTruthy()
    expect(document.title).toBe('Facetas | Brilhant Clinic')
  })

  it('avisa quando o procedimento do endereço não existe', async () => {
    renderAt('/procedimentos/nao-existe')

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Não encontramos este procedimento' }),
    ).toBeTruthy()
  })

  it('"Voltar aos procedimentos" leva à seção da página inicial', async () => {
    const router = renderAt('/procedimentos/facetas')

    fireEvent.click(await screen.findByRole('link', { name: 'Voltar aos procedimentos' }))

    expect(await screen.findByRole('region', { name: 'Procedimentos' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/')
    expect(router.state.location.hash).toBe('#procedimentos')
  })

  it('o segundo clique num procedimento da página inicial abre a página dele', async () => {
    const router = renderAt('/')
    // Sem largura de tela no jsdom, a lista é o acordeão: o primeiro toque abre, o segundo navega.
    fireEvent.click(await screen.findByRole('button', { name: 'Facetas em resina' }))
    fireEvent.click(screen.getByRole('button', { name: /^Facetas em resina/ }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Facetas em resina' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/procedimentos/facetas-em-resina')
  })

  it('o botão de agendamento do cabeçalho leva ao login, que volta para /agendar', async () => {
    const router = renderAt('/')
    // Outras seções também usam <header>; o do site é o que contém o menu principal.
    const header = (await screen.findByRole('navigation', { name: 'Principal' })).closest('header')

    fireEvent.click(within(header).getByRole('link', { name: 'Agendar Consulta' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/entrar')
    expect(router.state.location.search).toBe('?retorno=%2Fagendar')
  })
})

describe('menu móvel', () => {
  it('abre, informa o estado no botão e fecha ao escolher um link', async () => {
    const router = renderAt('/')
    const toggle = await screen.findByRole('button', { name: 'Abrir menu' })

    expect(toggle.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(toggle)

    const menu = screen.getByRole('dialog', { name: 'Menu' })
    expect(menu.hasAttribute('open')).toBe(true)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')

    fireEvent.click(within(menu).getByRole('link', { name: 'Contato' }))

    expect(menu.hasAttribute('open')).toBe(false)
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(router.state.location.hash).toBe('#contato')
  })

  it('fecha pelo botão de fechar', async () => {
    renderAt('/')

    fireEvent.click(await screen.findByRole('button', { name: 'Abrir menu' }))

    const menu = screen.getByRole('dialog', { name: 'Menu' })
    fireEvent.click(within(menu).getByRole('button', { name: 'Fechar menu' }))

    expect(menu.hasAttribute('open')).toBe(false)
  })
})
