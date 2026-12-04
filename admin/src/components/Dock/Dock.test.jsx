// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { OWNER, RECEPTION, sessionFor } from '../../test/api.js'
import { Dock } from './Dock.jsx'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

afterAll(() => {
  delete HTMLDialogElement.prototype.showModal
  delete HTMLDialogElement.prototype.close
})

afterEach(cleanup)

function renderDock({ staff = OWNER, path = '/agenda', variant = 'dock', showMore = true, onSignOut = () => {} } = {}) {
  const router = createMemoryRouter(
    [
      {
        path: '*',
        element: (
          <Dock permissions={sessionFor(staff).permissions} variant={variant} showMore={showMore} onSignOut={onSignOut} />
        ),
      },
    ],
    { initialEntries: [path] },
  )
  render(<RouterProvider router={router} />)
}

const nav = () => screen.getByRole('navigation', { name: 'Atalhos' })

describe.each([
  ['dock', 'dock'],
  ['barra segmentada do celular', 'segmented'],
])('Dock: %s', (_name, variant) => {
  it.each([
    ['proprietária', OWNER],
    ['recepção', RECEPTION],
  ])('%s: os 4 atalhos (Agenda, Pedidos, Nova e Números) e o "Mais"', (_label, staff) => {
    renderDock({ staff, variant })

    const names = within(nav())
      .getAllByRole('link')
      .map((link) => link.textContent)
    expect(names).toEqual(['Agenda', 'Pedidos', 'Nova', 'Números'])
    expect(within(nav()).getByRole('button', { name: /^Mais/ })).toBeTruthy()
  })

  it('usa a classe da sua apresentação e se chama "Atalhos" (o trilho é "Principal")', () => {
    renderDock({ variant })

    expect(nav().className).toBe(variant === 'segmented' ? 'dock--segmented' : 'dock')
  })

  it('as setas para a direita e para a esquerda movem o foco, com volta nas pontas, Home e End', () => {
    renderDock({ variant })
    const link = (name) => within(nav()).getByRole('link', { name })
    const more = () => within(nav()).getByRole('button', { name: 'Mais' })
    link('Agenda').focus()

    fireEvent.keyDown(link('Agenda'), { key: 'ArrowRight' })
    expect(document.activeElement).toBe(link('Pedidos'))

    fireEvent.keyDown(link('Pedidos'), { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(link('Agenda'))

    fireEvent.keyDown(link('Agenda'), { key: 'ArrowLeft' })
    expect(document.activeElement).toBe(more())

    fireEvent.keyDown(more(), { key: 'ArrowRight' })
    expect(document.activeElement).toBe(link('Agenda'))

    fireEvent.keyDown(link('Agenda'), { key: 'End' })
    expect(document.activeElement).toBe(more())

    fireEvent.keyDown(more(), { key: 'Home' })
    expect(document.activeElement).toBe(link('Agenda'))
  })
})

describe('Dock', () => {
  it('a partir de 1051 px (showMore desligado), o dock tem só os 4 atalhos: o trilho já tem tudo', () => {
    renderDock({ showMore: false })

    expect(within(nav()).getAllByRole('link')).toHaveLength(4)
    expect(within(nav()).queryByRole('button')).toBeNull()
  })

  it('a aba "Números" abre Indicadores', () => {
    renderDock()

    expect(within(nav()).getByRole('link', { name: 'Números' }).getAttribute('href')).toBe('/indicadores')
  })

  it('marca só o atalho da página atual', () => {
    renderDock({ path: '/pedidos' })

    const current = within(nav())
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')
    expect(current.map((link) => link.textContent)).toEqual(['Pedidos'])
  })

  it('"Mais" abre uma folha com os outros destinos da proprietária e o botão Sair', () => {
    renderDock()

    const more = within(nav()).getByRole('button', { name: 'Mais' })
    expect(more.getAttribute('aria-haspopup')).toBe('dialog')
    fireEvent.click(more)

    const sheet = screen.getByRole('dialog', { name: 'Mais' })
    expect(within(sheet).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Bloqueios',
      'Estoque',
      'Vendas',
      'Financeiro',
      'Equipe',
      'Configurações',
      'Auditoria',
      'Minha conta',
    ])
    expect(within(sheet).getByRole('button', { name: 'Sair' })).toBeTruthy()
  })

  it('"Mais" da recepção não traz Vendas, Financeiro, Equipe, Configurações nem Auditoria', () => {
    renderDock({ staff: RECEPTION })

    fireEvent.click(within(nav()).getByRole('button', { name: 'Mais' }))

    const sheet = screen.getByRole('dialog', { name: 'Mais' })
    expect(within(sheet).getAllByRole('link').map((link) => link.textContent)).toEqual([
      'Bloqueios',
      'Estoque',
      'Minha conta',
    ])
  })

  it('com a página atual dentro de "Mais", o botão diz qual é e leva data-current', () => {
    renderDock({ path: '/estoque' })

    const more = within(nav()).getByRole('button', { name: 'Mais, inclui a página atual: Estoque' })
    expect(more.getAttribute('data-current')).toBe('true')
  })

  it('escolher um destino fecha a folha', () => {
    renderDock()
    fireEvent.click(within(nav()).getByRole('button', { name: 'Mais' }))

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('link', { name: 'Minha conta' }))

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('Sair, na folha, avisa quem o usa', () => {
    const onSignOut = vi.fn()
    renderDock({ onSignOut })
    fireEvent.click(within(nav()).getByRole('button', { name: 'Mais' }))

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Sair' }))

    expect(onSignOut).toHaveBeenCalledTimes(1)
  })
})
