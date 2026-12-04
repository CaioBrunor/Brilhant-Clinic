// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MonthNav } from './MonthNav.jsx'

afterEach(cleanup)

function Harness({ initial = '2026-10', max = '2026-11', onChange = () => {} }) {
  const [month, setMonth] = useState(initial)

  return (
    <MonthNav
      month={month}
      max={max}
      onChange={(next) => {
        setMonth(next)
        onChange(next)
      }}
    />
  )
}

describe('MonthNav', () => {
  it('é uma navegação "Mês" com o mês por extenso numa região que anuncia a troca', () => {
    render(<Harness />)

    expect(screen.getByRole('navigation', { name: 'Mês' })).toBeTruthy()
    const label = screen.getByText('outubro de 2026')
    expect(label.getAttribute('aria-live')).toBe('polite')
  })

  it('as setas trocam o mês', () => {
    const onChange = vi.fn()
    render(<Harness onChange={onChange} />)

    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))
    expect(onChange).toHaveBeenLastCalledWith('2026-09')
    expect(screen.getByText('setembro de 2026')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }))
    fireEvent.click(screen.getByRole('button', { name: 'Próximo mês' }))
    expect(onChange).toHaveBeenLastCalledWith('2026-11')
  })

  it('o mês futuro não é oferecido: no mês atual, "Próximo mês" fica desabilitado', () => {
    render(<Harness initial="2026-11" />)

    expect(screen.getByRole('button', { name: 'Próximo mês' }).hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('button', { name: 'Mês anterior' }).hasAttribute('disabled')).toBe(false)
  })

  it('se o botão usado fica desabilitado, o foco vai ao outro (não se perde)', () => {
    render(<Harness initial="2026-10" />)

    const next = screen.getByRole('button', { name: 'Próximo mês' })
    next.focus()
    fireEvent.click(next)

    expect(next.hasAttribute('disabled')).toBe(true)
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Mês anterior' }))
  })
})
