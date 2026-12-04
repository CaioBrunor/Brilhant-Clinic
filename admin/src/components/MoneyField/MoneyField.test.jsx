// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MoneyField } from './MoneyField.jsx'

afterEach(cleanup)

describe('MoneyField', () => {
  it('campo de texto com rótulo, prefixo "R$" fora do <input>, teclado decimal e a dica da vírgula', () => {
    render(<MoneyField label="Valor" />)

    const input = screen.getByLabelText('Valor')
    expect(input.getAttribute('inputmode')).toBe('decimal')
    expect(input.getAttribute('autocomplete')).toBe('off')
    expect(input.getAttribute('placeholder')).toBe('0,00')
    expect(input.value).toBe('')
    expect(screen.getByText('Use vírgula para os centavos.')).toBeTruthy()
    expect(screen.getByText('R$')).toBeTruthy()
    expect(screen.getByText('R$').closest('input')).toBeNull()
  })

  it('o prefixo é decoração: o leitor de tela já ouve "Valor" e a dica', () => {
    render(<MoneyField label="Valor" />)

    expect(screen.getByText('R$').getAttribute('aria-hidden')).toBe('true')
  })

  it.each([
    ['1234,5', '1.234,50'],
    ['1234', '1.234,00'],
    ['1.234,56', '1.234,56'],
    ['0', '0,00'],
    ['R$ 80', '80,00'],
  ])('ao sair do campo mostra o valor formatado: "%s" vira "%s"', (typed, shown) => {
    render(<MoneyField label="Valor" />)
    const input = screen.getByLabelText('Valor')

    fireEvent.change(input, { target: { value: typed } })
    fireEvent.blur(input)

    expect(input.value).toBe(shown)
  })

  it('texto que não é valor fica como está (o erro é mostrado pelo formulário, sem adivinhar)', () => {
    render(<MoneyField label="Valor" />)
    const input = screen.getByLabelText('Valor')

    fireEvent.change(input, { target: { value: '12abc' } })
    fireEvent.blur(input)

    expect(input.value).toBe('12abc')
  })

  it('chama o onBlur de quem usa (o register do formulário) e mostra o erro', () => {
    const onBlur = vi.fn()
    render(<MoneyField label="Valor" error="Informe um valor." onBlur={onBlur} />)

    fireEvent.blur(screen.getByLabelText('Valor'))

    expect(onBlur).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Valor').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Informe um valor.')).toBeTruthy()
  })
})
