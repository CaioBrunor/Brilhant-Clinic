// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ChoiceField } from './ChoiceField.jsx'

afterEach(cleanup)

const OPTIONS = [
  { value: 'day', label: 'Dia inteiro' },
  { value: 'period', label: 'Período' },
]

describe('ChoiceField', () => {
  it('é um grupo de rádios nomeado pela legenda, com a opção atual marcada', () => {
    render(<ChoiceField legend="Tipo" name="kind" options={OPTIONS} value="day" onChange={() => {}} />)

    expect(screen.getByRole('group', { name: 'Tipo' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Dia inteiro' }).checked).toBe(true)
    expect(screen.getByRole('radio', { name: 'Período' }).checked).toBe(false)
  })

  it('escolher outra opção avisa o valor novo', () => {
    const onChange = vi.fn()
    render(<ChoiceField legend="Tipo" name="kind" options={OPTIONS} value="day" onChange={onChange} />)

    fireEvent.click(screen.getByRole('radio', { name: 'Período' }))

    expect(onChange).toHaveBeenCalledWith('period')
  })

  it('o marcado leva um ícone de confirmação (o estado não depende só da cor)', () => {
    render(<ChoiceField legend="Tipo" name="kind" options={OPTIONS} value="period" onChange={() => {}} />)

    const options = document.querySelectorAll('.choice-field__option')
    expect(options).toHaveLength(2)
    expect(options[1].querySelector('input').checked).toBe(true)
    expect(options[1].querySelector('svg').getAttribute('aria-hidden')).toBe('true')
  })
})
