// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseMoney } from '../../utils/money.js'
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

  it('a máscara tira o que não é número: letras somem enquanto se digita', () => {
    render(<MoneyField label="Valor" />)
    const input = screen.getByLabelText('Valor')

    fireEvent.change(input, { target: { value: '12abc' } })

    expect(input.value).toBe('12')
  })

  it('só letras: o campo fica vazio e o erro de "vazio" é o do formulário', () => {
    render(<MoneyField label="Valor" />)
    const input = screen.getByLabelText('Valor')

    fireEvent.change(input, { target: { value: 'abc' } })
    fireEvent.blur(input)

    expect(input.value).toBe('')
  })

  it('chama o onBlur de quem usa (o register do formulário) e mostra o erro', () => {
    const onBlur = vi.fn()
    render(<MoneyField label="Valor" error="Informe um valor." onBlur={onBlur} />)

    fireEvent.blur(screen.getByLabelText('Valor'))

    expect(onBlur).toHaveBeenCalledTimes(1)
    expect(screen.getByLabelText('Valor').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByText('Informe um valor.')).toBeTruthy()
  })

  it.each([
    ['120', '120'],
    ['1200', '1.200'],
    ['120,5', '120,5'],
    ['R$ 1.234,56', '1.234,56'],
    ['120.50', '120,50'],
  ])('enquanto a pessoa digita, a máscara formata: "%s" mostra "%s"', (typed, shown) => {
    render(<MoneyField label="Valor" />)
    const input = screen.getByLabelText('Valor')

    fireEvent.change(input, { target: { value: typed } })

    expect(input.value).toBe(shown)
  })

  it('a máscara roda ANTES do onChange do formulário: ele lê o valor já formatado', () => {
    const seen = []
    render(<MoneyField label="Valor" onChange={(event) => seen.push(event.target.value)} />)

    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '1200' } })

    expect(seen).toEqual(['1.200'])
  })

  it('ao sair, tira a vírgula solta do fim e completa os centavos', () => {
    render(<MoneyField label="Valor" />)
    const input = screen.getByLabelText('Valor')

    fireEvent.change(input, { target: { value: '120,' } })
    expect(input.value).toBe('120,')
    fireEvent.blur(input)

    expect(input.value).toBe('120,00')
  })

  it('digitar 120 vale R$ 120,00 para o formulário (parseMoney lê o que a máscara deixa)', () => {
    render(<MoneyField label="Valor" />)
    const input = screen.getByLabelText('Valor')

    fireEvent.change(input, { target: { value: '1200,5' } })

    expect(parseMoney(input.value)).toBe(120050)
    fireEvent.change(input, { target: { value: '120' } })
    expect(parseMoney(input.value)).toBe(12000)
  })

  it('o valor que a tela preenche passa pela máscara sem mudar', () => {
    render(<MoneyField label="Valor" />)
    const input = screen.getByLabelText('Valor')

    fireEvent.change(input, { target: { value: '1.234,56' } })

    expect(input.value).toBe('1.234,56')
  })
})

