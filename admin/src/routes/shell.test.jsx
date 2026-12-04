// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { DOCK_QUERY, RAIL_QUERY } from '../layouts/shellQueries.js'
import { StaffAuthProvider } from '../contexts/StaffAuthContext.jsx'
import { json, OWNER, RECEPTION, sessionFor, stubApi } from '../test/api.js'
import { routeConfig } from './routeConfig.jsx'

/*
 * A casca enquanto a tela carrega (docs/design-painel-administrativo.md, 0.16): sem a sessão, uma
 * casca neutra sem item de menu; com a sessão e o pacote da tela ainda a caminho, a casca com o menu
 * da pessoa e um esqueleto no lugar da tela. A tela da Agenda é segurada por um portão, para o teste
 * olhar o que aparece nesse intervalo.
 */
const gate = vi.hoisted(() => {
  let open
  const promise = new Promise((resolve) => {
    open = resolve
  })

  return { promise, open }
})

vi.mock('../pages/Agenda/AgendaPage.jsx', async (importOriginal) => {
  await gate.promise

  return importOriginal()
})

const ME = 'GET /api/admin/auth/me'

const WIDE_QUERIES = new Set([RAIL_QUERY, DOCK_QUERY, '(min-width: 64rem)'])

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderAgenda({ me, desktop = true }) {
  vi.stubGlobal('matchMedia', (query) => ({
    matches: desktop && WIDE_QUERIES.has(query),
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
  stubApi({
    [ME]: me,
    'GET /api/admin/appointments/pending-count': () => json({ data: { requested: 0, pendingApproval: 0, awaitingOutcome: 0 } }),
    'GET /api/admin/appointments': () => json({ data: { appointments: [] } }),
    'GET /api/admin/blocks': () => json({ data: { blocks: [] } }),
  })
  const router = createMemoryRouter(routeConfig, { initialEntries: ['/agenda'] })
  render(
    <StaffAuthProvider>
      <RouterProvider router={router} />
    </StaffAuthProvider>,
  )
}

describe('casca enquanto carrega', () => {
  it('sem a sessão, a casca é neutra: a marca e nenhum item de menu, de ação ou de nome', async () => {
    renderAgenda({ me: () => new Promise(() => {}) })

    const bar = await screen.findByRole('banner')
    expect(within(bar).getByRole('link', { name: /Brilhant Clinic/ }).getAttribute('href')).toBe('/agenda')
    expect(within(bar).queryByRole('button')).toBeNull()
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(screen.getByRole('main').querySelectorAll('a, button')).toHaveLength(0)
    expect(screen.getByRole('main').textContent).toContain('Verificando sua sessão')
  })

  it('com a sessão e a tela ainda a caminho, a casca mostra o menu da proprietária e um esqueleto', async () => {
    renderAgenda({ me: () => json({ data: sessionFor(OWNER) }) })

    const rail = await screen.findByRole('navigation', { name: 'Principal' })
    expect(within(rail).getAllByRole('link')).toHaveLength(11)
    expect(within(screen.getByRole('navigation', { name: 'Atalhos' })).getAllByRole('link')).toHaveLength(4)
    expect(screen.getByRole('main').textContent).toContain('Carregando a tela')
    expect(screen.queryByRole('heading', { level: 1, name: 'Agenda' })).toBeNull()
    expect(within(screen.getByRole('banner')).getByRole('button', { name: 'Sair' })).toBeTruthy()
  })

  it('a recepção nunca vê item de dinheiro, equipe, configurações ou auditoria, nem no esqueleto', async () => {
    renderAgenda({ me: () => json({ data: sessionFor(RECEPTION) }) })

    const rail = await screen.findByRole('navigation', { name: 'Principal' })
    expect(within(rail).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Agenda',
      'Pedidos',
      'Nova consulta',
      'Bloqueios',
      'Indicadores',
      'Estoque',
    ])
    expect(screen.getByRole('main').textContent).toContain('Carregando a tela')
    expect(document.body.textContent).not.toMatch(/Vendas|Financeiro|Equipe|Configurações|Auditoria/)
  })

  it('no celular, o esqueleto aparece sob a barra segmentada de atalhos', async () => {
    renderAgenda({ me: () => json({ data: sessionFor(OWNER) }), desktop: false })

    const shortcuts = await screen.findByRole('navigation', { name: 'Atalhos' })
    expect(shortcuts.classList.contains('dock--segmented')).toBe(true)
    expect(screen.queryByRole('navigation', { name: 'Principal' })).toBeNull()
    expect(screen.getByRole('main').textContent).toContain('Carregando a tela')
  })

  it('quando o pacote da tela chega, o esqueleto dá lugar à tela', async () => {
    renderAgenda({ me: () => json({ data: sessionFor(OWNER) }) })
    const railBefore = await screen.findByRole('navigation', { name: 'Principal' })
    const barBefore = document.querySelector('.topbar')

    gate.open()

    expect(await screen.findByRole('heading', { level: 1, name: 'Agenda' }, { timeout: 15000 })).toBeTruthy()
    await waitFor(() => expect(screen.getByRole('main').textContent).not.toContain('Carregando a tela'))
    // A casca é a mesma: o trilho e a barra de topo não são remontados quando a tela chega.
    expect(screen.getByRole('navigation', { name: 'Principal' })).toBe(railBefore)
    expect(document.querySelector('.topbar')).toBe(barBefore)
  }, 20000)
})
