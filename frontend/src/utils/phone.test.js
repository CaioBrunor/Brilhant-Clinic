import { describe, expect, it } from 'vitest'
import { formatPhone } from './phone.js'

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
