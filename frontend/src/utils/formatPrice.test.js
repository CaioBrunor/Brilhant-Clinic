import { describe, expect, it } from 'vitest'
import { formatPrice } from './formatPrice.js'

// O Intl separa "R$" do número com um espaço sem quebra; os testes não dependem desse caractere.
const normalize = (text) => text.replace(/\s/g, ' ')

describe('formatPrice', () => {
  it.each([
    [120000, 'R$ 1.200,00'],
    [30000, 'R$ 300,00'],
    [150050, 'R$ 1.500,50'],
    [0, 'R$ 0,00'],
  ])('formata %i centavos como "%s"', (cents, expected) => {
    expect(normalize(formatPrice(cents))).toBe(expected)
  })
})
