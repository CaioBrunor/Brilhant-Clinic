import { describe, expect, it } from 'vitest'
import { formatSecret, isTotpUri, qrDataUrl } from './otpauth.js'

const VALID = 'otpauth://totp/Painel%20Brilhant:maria%40clinica.test?secret=JBSWY3DPEHPK3PXP&issuer=Painel'

describe('isTotpUri', () => {
  it('aceita só o endereço otpauth://totp/', () => {
    expect(isTotpUri(VALID)).toBe(true)
  })

  it.each([
    ['outro tipo de OTP', 'otpauth://hotp/x?secret=ABC'],
    ['esquema de script', 'javascript:alert(1)'],
    ['endereço web', 'https://exemplo.test/otpauth://totp/x'],
    ['esquema com letras maiúsculas', 'OTPAUTH://totp/x?secret=ABC'],
    ['texto antes do esquema', ' otpauth://totp/x?secret=ABC'],
    ['espaço dentro do endereço', 'otpauth://totp/x?secret=A BC'],
    ['quebra de linha', 'otpauth://totp/x?secret=ABC\n<script>'],
    ['tamanho absurdo', `otpauth://totp/${'a'.repeat(600)}`],
    ['vazio', ''],
    ['não é texto', null],
  ])('recusa %s', (_label, value) => {
    expect(isTotpUri(value)).toBe(false)
  })
})

describe('formatSecret', () => {
  it('agrupa a chave de 4 em 4 para digitar com calma', () => {
    expect(formatSecret('JBSWY3DPEHPK3PXP')).toBe('JBSW Y3DP EHPK 3PXP')
  })

  it('não quebra uma chave que não é múltipla de 4', () => {
    expect(formatSecret('ABCDEFG')).toBe('ABCD EFG')
  })
})

describe('qrDataUrl', () => {
  it('gera uma imagem SVG como data: URL, sem script nem referência externa', () => {
    const url = qrDataUrl(VALID)

    expect(url.startsWith('data:image/svg+xml,')).toBe(true)

    const svg = decodeURIComponent(url.slice('data:image/svg+xml,'.length))
    expect(svg).toMatch(/^<svg\b/)
    expect(svg).not.toMatch(/<script|href=|onload|<image|<foreignObject/i)
  })

  it('desenha o endereço inteiro: muda quando o endereço muda', () => {
    expect(qrDataUrl(VALID)).not.toBe(qrDataUrl(VALID.replace('JBSWY3DPEHPK3PXP', 'KRSXG5CTMVRXEZLU')))
  })

  it('não gera QR para um endereço que não é otpauth://totp/', () => {
    expect(() => qrDataUrl('https://exemplo.test')).toThrow()
  })
})
