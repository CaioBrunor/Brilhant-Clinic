import { describe, expect, it } from 'vitest'
import { buildReturnLink } from './returnLink.js'

describe('buildReturnLink', () => {
  it('acrescenta o retorno codificado à rota', () => {
    expect(buildReturnLink('/cadastro', '/agendar')).toBe('/cadastro?retorno=%2Fagendar')
    expect(buildReturnLink('/entrar', '/agendar?dia=2026-12-01')).toBe(
      '/entrar?retorno=%2Fagendar%3Fdia%3D2026-12-01',
    )
  })

  it('sem retorno, devolve a rota pura', () => {
    expect(buildReturnLink('/cadastro', null)).toBe('/cadastro')
  })
})
