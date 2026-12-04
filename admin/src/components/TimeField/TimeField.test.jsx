// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TimeField } from './TimeField.jsx'

afterEach(cleanup)

describe('TimeField', () => {
  it('com `endOfDay`, a hora 24 (fim do dia) também é oferecida, só ela a mais', () => {
    render(<TimeField legend="Às" endOfDay hourProps={{ name: 'hour' }} minuteProps={{ name: 'minute' }} />)

    const [hour] = within(screen.getByRole('group', { name: 'Às' })).getAllByRole('combobox')
    const options = within(hour).getAllByRole('option').map((option) => option.textContent)

    expect(options.slice(-2)).toEqual(['23', '24'])
    expect(options).toHaveLength(26)
  })

  it('é um grupo nomeado pela legenda, com dois campos: Hora (00 a 23) e Minutos (de 15 em 15)', () => {
    render(<TimeField legend="Horário" hourProps={{ name: 'hour' }} minuteProps={{ name: 'minute' }} />)

    const group = screen.getByRole('group', { name: 'Horário' })
    const [hour, minutes] = within(group).getAllByRole('combobox')

    expect(within(hour).getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Hora',
      ...Array.from({ length: 24 }, (_, index) => String(index).padStart(2, '0')),
    ])
    expect(within(minutes).getAllByRole('option').map((option) => option.textContent)).toEqual(['Minutos', '00', '15', '30', '45'])
    expect(screen.getByLabelText('Hora')).toBe(hour)
    expect(screen.getByLabelText('Minutos')).toBe(minutes)
  })

  it('repassa as props aos dois campos (o register do formulário)', () => {
    const onChange = vi.fn()
    render(<TimeField legend="Horário" hourProps={{ name: 'hour', onChange }} minuteProps={{ name: 'minute' }} />)

    fireEvent.change(screen.getByLabelText('Hora'), { target: { value: '09' } })

    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('com erro, marca os dois campos e mostra a mensagem com ícone, ligada ao grupo', () => {
    render(<TimeField legend="Horário" hourProps={{}} minuteProps={{}} error="Escolha o horário." />)

    expect(screen.getByLabelText('Hora').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByLabelText('Minutos').getAttribute('aria-invalid')).toBe('true')
    const group = screen.getByRole('group', { name: 'Horário' })
    expect(document.getElementById(group.getAttribute('aria-describedby')).textContent).toBe('Escolha o horário.')
  })
})
