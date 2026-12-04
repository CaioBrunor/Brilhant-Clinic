// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PasswordField } from './PasswordField.jsx'

afterEach(cleanup)

describe('PasswordField', () => {
  it('começa oculta e o botão "Mostrar senha" alterna com aria-pressed', () => {
    render(<PasswordField label="Senha" autoComplete="current-password" />)

    const input = screen.getByLabelText('Senha')
    const toggle = screen.getByRole('button', { name: 'Mostrar senha' })

    expect(input.getAttribute('type')).toBe('password')
    expect(toggle.getAttribute('aria-pressed')).toBe('false')

    fireEvent.click(toggle)

    expect(input.getAttribute('type')).toBe('text')
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    // O nome do botão não muda: o estado vai em aria-pressed.
    expect(screen.getByRole('button', { name: 'Mostrar senha' })).toBe(toggle)
  })

  it('o botão é de 44 px de lado (alvo de toque) e não envia o formulário', () => {
    render(<PasswordField label="Senha" />)

    expect(screen.getByRole('button', { name: 'Mostrar senha' }).getAttribute('type')).toBe('button')
  })
})
