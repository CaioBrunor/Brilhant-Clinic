// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppBar } from './AppBar.jsx'

afterEach(cleanup)

const staff = { id: 's1', name: 'brunna Emanuelly', role: 'OWNER', photoVersion: null }

function renderBar(props = {}, path = '/agenda') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AppBar staff={staff} onSignOut={vi.fn()} showAccount {...props} />
    </MemoryRouter>,
  )
}

describe('AppBar: avatar', () => {
  it('sem foto, o link para Minha conta mostra a inicial', () => {
    renderBar()

    const link = screen.getByRole('link', { name: 'Minha conta' })

    expect(within(link).getByText('B')).toBeTruthy()
    expect(link.querySelector('img')).toBeNull()
  })

  it('com foto, a imagem decorativa fica por cima da inicial e o nome do link continua o mesmo', () => {
    renderBar({ staff: { ...staff, photoVersion: '1764000000' } })

    const link = screen.getByRole('link', { name: 'Minha conta' })
    const image = link.querySelector('img')

    expect(image.getAttribute('src')).toBe('/api/admin/staff-photos/s1?v=1764000000')
    expect(image.getAttribute('alt')).toBe('')
    expect(within(link).getByText('B')).toBeTruthy()
  })

  it('se a imagem falha, a inicial fica como hoje', () => {
    renderBar({ staff: { ...staff, photoVersion: 'v1' } })
    const link = screen.getByRole('link', { name: 'Minha conta' })

    fireEvent.error(link.querySelector('img'))

    expect(link.querySelector('img')).toBeNull()
    expect(within(link).getByText('B')).toBeTruthy()
  })

  it('sem o avatar (celular), a barra continua com Sair e o tema', () => {
    renderBar({ showAccount: false })

    expect(screen.queryByRole('link', { name: 'Minha conta' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Sair' })).toBeTruthy()
    expect(screen.getByRole('switch', { name: 'Tema escuro' })).toBeTruthy()
  })
})

describe('AppBar: botão de tema', () => {
  it('fica entre "Sair" e o avatar, nesta ordem do HTML (e do Tab)', () => {
    const { container } = renderBar()

    const order = [...container.querySelectorAll('.topbar__actions > *')].map(
      (element) => element.getAttribute('aria-label') ?? element.textContent,
    )

    expect(order).toEqual(['Sair', 'Tema escuro', 'Minha conta'])
  })

  it('sem a sessão carregada (sem onSignOut), só a marca', () => {
    renderBar({ onSignOut: undefined })

    expect(screen.queryByRole('switch')).toBeNull()
  })
})
