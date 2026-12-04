import { describe, expect, it } from 'vitest'
import { formatMoney, formatMoneyInput, parseMoney } from './money.js'

// O Intl põe um espaço sem quebra entre "R$" e o número; nos testes, um espaço comum basta.
const plain = (text) => text.replace(/ /g, ' ')

describe('parseMoney', () => {
  it.each([
    ['1.234,56', 123456],
    ['1234,56', 123456],
    ['1234', 123400],
    ['0', 0],
    ['0,00', 0],
    ['0,5', 50],
    ['12,5', 1250],
    ['150', 15000],
    ['1.000', 100000],
    ['1.234.567,89', 123456789],
    ['  80,00  ', 8000],
    ['R$ 80,00', 8000],
    ['R$80', 8000],
  ])('"%s" vira %i centavos', (text, cents) => {
    expect(parseMoney(text)).toBe(cents)
  })

  it.each([
    ['vazio', ''],
    ['só espaços', '   '],
    ['texto', 'abc'],
    ['negativo', '-10'],
    ['negativo com sinal de menos', '−10,00'],
    ['ponto como decimal', '12.50'],
    ['três casas decimais', '1,234'],
    ['milhar mal posto', '1.23,45'],
    ['duas vírgulas', '1,2,3'],
    ['letras no meio', '12a,50'],
    ['notação científica', '1e3'],
    ['mais de um símbolo', 'R$ R$ 5'],
    ['vírgula sem número', ','],
    ['nulo', null],
    ['não é texto', 12],
  ])('recusa %s', (_label, text) => {
    expect(parseMoney(text)).toBeNull()
  })

  it('recusa um valor absurdo (mais de R$ 1 bilhão), que estouraria o inteiro do banco', () => {
    expect(parseMoney('9.999.999.999,99')).toBeNull()
  })
})

describe('formatMoney', () => {
  it.each([
    [123456, 'R$ 1.234,56'],
    [0, 'R$ 0,00'],
    [5, 'R$ 0,05'],
    [100, 'R$ 1,00'],
    [100000000, 'R$ 1.000.000,00'],
  ])('%i centavos viram "%s"', (cents, text) => {
    expect(plain(formatMoney(cents))).toBe(text)
  })

  it('negativo leva o sinal de menos de verdade (U+2212) antes do R$', () => {
    expect(plain(formatMoney(-8000))).toBe('−R$ 80,00')
    expect(formatMoney(-8000).startsWith('−')).toBe(true)
  })

  it('usa o espaço sem quebra entre o R$ e o número (não quebra a linha no meio do valor)', () => {
    expect(formatMoney(123456)).toContain(' ')
  })
})

describe('formatMoneyInput', () => {
  it('valor para o campo: milhar com ponto e centavos com vírgula, sem o R$', () => {
    expect(formatMoneyInput(123456)).toBe('1.234,56')
    expect(formatMoneyInput(0)).toBe('0,00')
    expect(formatMoneyInput(5)).toBe('0,05')
  })

  it('volta para os mesmos centavos quando lido de novo (ida e volta)', () => {
    for (const cents of [0, 1, 99, 100, 12345, 123456, 99999999]) {
      expect(parseMoney(formatMoneyInput(cents))).toBe(cents)
    }
  })
})
