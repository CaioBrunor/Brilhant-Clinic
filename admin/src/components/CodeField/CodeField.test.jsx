// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { CodeField } from './CodeField.jsx'

afterEach(cleanup)

describe('CodeField', () => {
  it('código do app: um único <input> com teclado numérico que o celular preenche sozinho', () => {
    render(<CodeField label="Código do autenticador" />)

    const input = screen.getByLabelText('Código do autenticador')

    expect(screen.getAllByRole('textbox')).toHaveLength(1)
    expect(input.getAttribute('inputmode')).toBe('numeric')
    expect(input.getAttribute('autocomplete')).toBe('one-time-code')
    expect(input.getAttribute('spellcheck')).toBe('false')
    // O texto mostrado leva um espaço ("123 456"): nada de maxlength nem pattern que o recuse.
    expect(input.hasAttribute('maxlength')).toBe(false)
    expect(input.hasAttribute('pattern')).toBe(false)
  })

  it('código de recuperação: texto livre em maiúsculas, sem autopreenchimento nem corretor', () => {
    render(<CodeField label="Código de recuperação" variant="recovery" />)

    const input = screen.getByLabelText('Código de recuperação')

    expect(input.getAttribute('inputmode')).toBeNull()
    expect(input.getAttribute('autocomplete')).toBe('off')
    expect(input.getAttribute('autocapitalize')).toBe('characters')
    expect(input.getAttribute('autocorrect')).toBe('off')
    expect(input.getAttribute('spellcheck')).toBe('false')
    expect(input.hasAttribute('maxlength')).toBe(false)
  })

  it('código do app: formata "123 456" e repassa o evento já formatado ao formulário', () => {
    const onChange = vi.fn((event) => event.target.value)
    render(<CodeField label="Código do autenticador" onChange={onChange} />)
    const input = screen.getByLabelText('Código do autenticador')

    fireEvent.input(input, { target: { value: '123456' } })

    expect(input.value).toBe('123 456')
    expect(onChange.mock.results[0].value).toBe('123 456')
  })

  it('código do app: aceita colar com hífen e ignora o que passa de 6 dígitos', () => {
    render(<CodeField label="Código do autenticador" />)
    const input = screen.getByLabelText('Código do autenticador')

    fireEvent.input(input, { target: { value: '123-456' } })
    expect(input.value).toBe('123 456')

    fireEvent.input(input, { target: { value: '123 4567' } })
    expect(input.value).toBe('123 456')
  })

  it('código de recuperação: maiúsculas e hífen sozinho depois do 5º caractere', () => {
    render(<CodeField label="Código de recuperação" variant="recovery" />)
    const input = screen.getByLabelText('Código de recuperação')

    fireEvent.input(input, { target: { value: 'abcdefghjk' } })

    expect(input.value).toBe('ABCDE-FGHJK')
  })

  it('Backspace no fim apaga um caractere por vez, sem travar no espaço nem no hífen', () => {
    render(<CodeField label="Código do autenticador" />)
    const input = screen.getByLabelText('Código do autenticador')
    input.focus()
    fireEvent.input(input, { target: { value: '1234' } })
    expect(input.value).toBe('123 4')

    for (const expected of ['123', '12']) {
      fireEvent.input(input, { target: { value: input.value.slice(0, -1) }, inputType: 'deleteContentBackward' })
      expect(input.value).toBe(expected)
    }
  })

  it('mantém dica e erro do campo de texto', () => {
    render(<CodeField label="Código" hint="6 dígitos." error="O código tem 6 dígitos." />)

    expect(screen.getByLabelText('Código').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('6 dígitos.')).toBeTruthy()
  })
})
