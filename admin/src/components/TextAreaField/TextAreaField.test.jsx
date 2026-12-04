// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { TextAreaField } from './TextAreaField.jsx'

afterEach(cleanup)

describe('TextAreaField', () => {
  it('liga rótulo, dica e erro ao campo', () => {
    render(<TextAreaField label="Motivo" hint="Uso interno." error="Muito longo." maxLength={200} />)

    const field = screen.getByLabelText('Motivo')
    expect(field.tagName).toBe('TEXTAREA')
    expect(field.getAttribute('aria-invalid')).toBe('true')
    const ids = field.getAttribute('aria-describedby').split(' ')
    expect(document.getElementById(ids[0]).textContent).toBe('Uso interno.')
    expect(document.getElementById(ids[1]).textContent).toBe('Muito longo.')
  })

  it('limita o texto e mostra o contador, que acompanha a digitação e não é uma região viva', () => {
    const onChange = vi.fn()
    render(<TextAreaField label="Motivo" maxLength={200} onChange={onChange} />)

    expect(screen.getByLabelText('Motivo').getAttribute('maxlength')).toBe('200')
    const counter = screen.getByText('0/200')
    expect(counter.getAttribute('aria-live')).toBeNull()
    expect(counter.closest('[aria-live]')).toBeNull()

    fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: 'Almoço' } })

    expect(screen.getByText('6/200')).toBeTruthy()
    expect(onChange).toHaveBeenCalledTimes(1)
  })
})
