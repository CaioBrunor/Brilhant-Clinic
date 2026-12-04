// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { OWNER, RECEPTION, sessionFor } from '../../test/api.js'
import { Rail } from './Rail.jsx'

afterEach(cleanup)

function renderRail({ staff = OWNER, path = '/agenda' } = {}) {
  const router = createMemoryRouter([{ path: '*', element: <Rail permissions={sessionFor(staff).permissions} /> }], {
    initialEntries: [path],
  })
  render(<RouterProvider router={router} />)
}

const nav = () => screen.getByRole('navigation', { name: 'Principal' })
const labels = () =>
  within(nav())
    .getAllByRole('link')
    .map((link) => link.textContent)

describe('Rail (trilho)', () => {
  it('a proprietária vê todos os destinos, sem "Minha conta" (é o avatar da barra de topo)', () => {
    renderRail({ staff: OWNER })

    expect(labels()).toEqual([
      'Agenda',
      'Pedidos',
      'Nova consulta',
      'Bloqueios',
      'Indicadores',
      'Estoque',
      'Vendas',
      'Financeiro',
      'Equipe',
      'Configurações',
      'Auditoria',
    ])
  })

  it('a recepção não vê Vendas, Financeiro, Equipe, Configurações nem Auditoria', () => {
    renderRail({ staff: RECEPTION })

    expect(labels()).toEqual(['Agenda', 'Pedidos', 'Nova consulta', 'Bloqueios', 'Indicadores', 'Estoque'])
  })

  it('cada item tem nome acessível (texto oculto, não aria-label) e o ícone é decorativo', () => {
    renderRail()

    const link = within(nav()).getByRole('link', { name: 'Financeiro' })
    expect(link.hasAttribute('aria-label')).toBe(false)
    expect(link.getAttribute('title')).toBe('Financeiro')
    expect(link.querySelector('svg').getAttribute('aria-hidden')).toBe('true')
  })

  it('marca só a página atual com aria-current', () => {
    renderRail({ path: '/pedidos' })

    const current = within(nav())
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')
    expect(current.map((link) => link.textContent)).toEqual(['Pedidos'])
  })

  it('separa os dois grupos de destinos', () => {
    renderRail()

    expect(nav().querySelectorAll('ul')).toHaveLength(2)
  })

  it('as setas para cima e para baixo movem o foco, Home e End vão às pontas, e nada abre sozinho', () => {
    renderRail()
    const link = (name) => within(nav()).getByRole('link', { name })
    link('Agenda').focus()

    fireEvent.keyDown(link('Agenda'), { key: 'ArrowDown' })
    expect(document.activeElement).toBe(link('Pedidos'))

    fireEvent.keyDown(link('Pedidos'), { key: 'ArrowUp' })
    expect(document.activeElement).toBe(link('Agenda'))

    fireEvent.keyDown(link('Agenda'), { key: 'ArrowUp' })
    expect(document.activeElement).toBe(link('Auditoria'))

    fireEvent.keyDown(link('Auditoria'), { key: 'Home' })
    expect(document.activeElement).toBe(link('Agenda'))

    fireEvent.keyDown(link('Agenda'), { key: 'End' })
    expect(document.activeElement).toBe(link('Auditoria'))
    // A seta só move o foco: a página atual continua sendo a Agenda.
    expect(link('Agenda').getAttribute('aria-current')).toBe('page')
  })

  it('as setas horizontais não fazem nada no trilho (vertical)', () => {
    renderRail()
    const agenda = within(nav()).getByRole('link', { name: 'Agenda' })
    agenda.focus()

    fireEvent.keyDown(agenda, { key: 'ArrowRight' })

    expect(document.activeElement).toBe(agenda)
  })
})
