import { describe, expect, it } from 'vitest'
import { buildDirectionsUrl, buildWhatsAppUrl, formatAddressLine } from './contact.js'

describe('buildWhatsAppUrl', () => {
  it('monta o link wa.me com o DDI do Brasil a partir do número nacional', () => {
    expect(buildWhatsAppUrl('83 98808-1231')).toBe('https://wa.me/5583988081231')
  })

  it('não duplica o DDI quando o número já está no formato internacional', () => {
    expect(buildWhatsAppUrl('+55 (83) 98808-1231')).toBe('https://wa.me/5583988081231')
  })

  it('trata 55 como DDD quando o número tem o tamanho nacional', () => {
    expect(buildWhatsAppUrl('55 99999-1234')).toBe('https://wa.me/5555999991234')
  })

  it('inclui a mensagem inicial codificada', () => {
    expect(buildWhatsAppUrl('83 98808-1231', 'Olá! Gostaria de agendar uma consulta.')).toBe(
      'https://wa.me/5583988081231?text=Ol%C3%A1!%20Gostaria%20de%20agendar%20uma%20consulta.',
    )
  })

  it('ignora mensagem vazia', () => {
    expect(buildWhatsAppUrl('83 98808-1231', '   ')).toBe('https://wa.me/5583988081231')
  })

  it('rejeita número sem DDD', () => {
    expect(() => buildWhatsAppUrl('98808-1231')).toThrow(/DDD/)
  })
})

describe('formatAddressLine', () => {
  it('junta as partes do endereço em uma única linha', () => {
    expect(
      formatAddressLine({
        street: 'Rua João Florentino de Carvalho, 117',
        district: 'José Pinheiro',
        city: 'Campina Grande',
        state: 'PB',
        postalCode: '58407-370',
      }),
    ).toBe('Rua João Florentino de Carvalho, 117, José Pinheiro, Campina Grande - PB, 58407-370')
  })
})

describe('buildDirectionsUrl', () => {
  it('monta a rota do Google Maps com o endereço como destino', () => {
    expect(buildDirectionsUrl('Rua João Florentino de Carvalho, 117, Campina Grande - PB')).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=Rua%20Jo%C3%A3o%20Florentino%20de%20Carvalho%2C%20117%2C%20Campina%20Grande%20-%20PB',
    )
  })

  it('rejeita endereço vazio', () => {
    expect(() => buildDirectionsUrl('  ')).toThrow(/endereço/)
  })
})
