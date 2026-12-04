import { describe, expect, it } from 'vitest'
import { formatPhone, isBrazilianPhone, phoneLinks } from './phone.js'

describe('formatPhone', () => {
  it('formata celular e fixo brasileiros', () => {
    expect(formatPhone('+5583988081231')).toBe('(83) 98808-1231')
    expect(formatPhone('+558333221234')).toBe('(83) 3322-1234')
  })

  it('devolve o texto original quando não reconhece o formato', () => {
    expect(formatPhone('+14155550123')).toBe('+14155550123')
    expect(formatPhone(undefined)).toBe('')
  })
})

describe('phoneLinks', () => {
  it('monta tel: e wa.me só a partir do número normalizado (E.164), sem mensagem pronta', () => {
    expect(phoneLinks('+5583988081231')).toEqual({
      tel: 'tel:+5583988081231',
      whatsapp: 'https://wa.me/5583988081231',
    })
  })

  it.each([
    ['texto digitado', '(83) 98808-1231'],
    ['sem o +', '5583988081231'],
    ['com letras', '+55839880abcd'],
    ['com espaço', '+55 83 98808 1231'],
    ['curto demais', '+5583'],
    ['injeção em wa.me', '+5583988081231?text=oi'],
    ['vazio', ''],
    ['nulo', null],
  ])('recusa %s: sem link', (_label, value) => {
    expect(phoneLinks(value)).toBeNull()
  })
})

describe('isBrazilianPhone', () => {
  it.each(['(83) 98808-1231', '83988081231', '+55 83 98808-1231', '55 83 3322-1234', '083 98808-1231'])(
    'aceita %s',
    (value) => {
      expect(isBrazilianPhone(value)).toBe(true)
    },
  )

  it.each(['', '98808-1231', '(83) 8808-1231', '+1 415 555 0123', 'abc', '(00) 98808-1231'])(
    'recusa "%s"',
    (value) => {
      expect(isBrazilianPhone(value)).toBe(false)
    },
  )
})
