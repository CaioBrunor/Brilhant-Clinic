// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PeriodNav } from './PeriodNav.jsx'

afterEach(cleanup)

function renderNav(props = {}) {
  const handlers = { onPrevious: vi.fn(), onNext: vi.fn(), onToday: vi.fn() }
  render(
    <PeriodNav
      label="ter., 24 de nov."
      previousLabel="Dia anterior"
      nextLabel="Próximo dia"
      todayLabel="Hoje"
      {...handlers}
      {...props}
    />,
  )
  return handlers
}

describe('PeriodNav', () => {
  it('é uma navegação nomeada, com o período numa região que anuncia a troca', () => {
    renderNav()

    expect(screen.getByRole('navigation', { name: 'Período' })).toBeTruthy()
    const label = screen.getByText('ter., 24 de nov.')
    expect(label.getAttribute('aria-live')).toBe('polite')
  })

  it('as setas e "Hoje" chamam cada ação', () => {
    const { onPrevious, onNext, onToday } = renderNav()

    fireEvent.click(screen.getByRole('button', { name: 'Dia anterior' }))
    fireEvent.click(screen.getByRole('button', { name: 'Próximo dia' }))
    fireEvent.click(screen.getByRole('button', { name: 'Hoje' }))

    expect(onPrevious).toHaveBeenCalledTimes(1)
    expect(onNext).toHaveBeenCalledTimes(1)
    expect(onToday).toHaveBeenCalledTimes(1)
  })

  it('o limite da janela desabilita a seta (a recepção não vai além de 60 dias atrás)', () => {
    renderNav({ previousDisabled: true })

    expect(screen.getByRole('button', { name: 'Dia anterior' }).hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('button', { name: 'Próximo dia' }).hasAttribute('disabled')).toBe(false)
  })
})
