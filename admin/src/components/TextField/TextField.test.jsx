// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { TextField } from './TextField.jsx'

afterEach(cleanup)

describe('TextField', () => {
  it('liga o rótulo ao campo', () => {
    render(<TextField label="E-mail" type="email" />)

    expect(screen.getByLabelText('E-mail').tagName).toBe('INPUT')
  })

  it('liga a dica ao campo por aria-describedby', () => {
    render(<TextField label="Telefone" hint="Com DDD." />)

    const input = screen.getByLabelText('Telefone')
    expect(document.getElementById(input.getAttribute('aria-describedby')).textContent).toBe('Com DDD.')
    expect(input.getAttribute('aria-invalid')).toBeNull()
  })

  it('com erro: aria-invalid, mensagem ligada ao campo e ícone (nunca só a cor)', () => {
    render(<TextField label="Senha" hint="10 caracteres." error="Informe a senha." />)

    const input = screen.getByLabelText('Senha')
    const ids = input.getAttribute('aria-describedby').split(' ')

    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(ids).toHaveLength(2)
    const error = document.getElementById(ids[1])
    expect(error.textContent).toBe('Informe a senha.')
    expect(error.querySelector('svg')).toBeTruthy()
  })

  it('mostra a ação extra dentro da caixa do campo', () => {
    render(<TextField label="Senha" action={<button type="button">Ação</button>} />)

    expect(screen.getByRole('button', { name: 'Ação' })).toBeTruthy()
  })

  it('repassa ref e as demais props ao <input>', () => {
    const ref = { current: null }
    render(<TextField label="Nome" ref={ref} autoComplete="username" maxLength={20} />)

    expect(ref.current).toBe(screen.getByLabelText('Nome'))
    expect(ref.current.getAttribute('autocomplete')).toBe('username')
    expect(ref.current.getAttribute('maxlength')).toBe('20')
  })
})
