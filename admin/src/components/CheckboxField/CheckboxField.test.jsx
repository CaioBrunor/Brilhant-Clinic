// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CheckboxField } from './CheckboxField.jsx'

afterEach(cleanup)

describe('CheckboxField', () => {
  it('o rótulo e a caixa são um alvo só: clicar no texto marca', () => {
    const onChange = vi.fn()
    render(<CheckboxField label="Fora do horário de atendimento" onChange={onChange} />)

    fireEvent.click(screen.getByText('Fora do horário de atendimento'))

    expect(onChange).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('checkbox', { name: 'Fora do horário de atendimento' })).toBeTruthy()
  })

  it('liga a dica à caixa', () => {
    render(<CheckboxField label="Item" hint="Só a proprietária." />)

    const box = screen.getByRole('checkbox')
    expect(document.getElementById(box.getAttribute('aria-describedby')).textContent).toBe('Só a proprietária.')
  })
})
