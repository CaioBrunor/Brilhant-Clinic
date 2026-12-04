// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { SelectField } from './SelectField.jsx'

afterEach(cleanup)

describe('SelectField', () => {
  it('liga o rótulo, a dica e o erro à lista e marca o erro com ícone', () => {
    render(
      <SelectField label="Procedimento" hint="Escolha um." error="Escolha o procedimento.">
        <option value="">Escolha</option>
        <optgroup label="Odontologia">
          <option value="1">Facetas</option>
        </optgroup>
      </SelectField>,
    )

    const select = screen.getByLabelText('Procedimento')
    expect(select.tagName).toBe('SELECT')
    expect(select.getAttribute('aria-invalid')).toBe('true')
    const ids = select.getAttribute('aria-describedby').split(' ')
    expect(document.getElementById(ids[0]).textContent).toBe('Escolha um.')
    expect(document.getElementById(ids[1]).querySelector('svg')).toBeTruthy()
    expect(screen.getByRole('group', { name: 'Odontologia' })).toBeTruthy()
  })

  it('repassa ref e props ao <select>', () => {
    const ref = { current: null }
    render(
      <SelectField label="Hora" ref={ref} defaultValue="09">
        <option value="09">09</option>
      </SelectField>,
    )

    expect(ref.current).toBe(screen.getByLabelText('Hora'))
    expect(ref.current.value).toBe('09')
  })
})
