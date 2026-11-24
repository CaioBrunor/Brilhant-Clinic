import { describe, expect, it } from 'vitest'
import { DEFAULT_RETURN_PATH, safeReturnPath } from './safeReturnPath.js'

describe('safeReturnPath', () => {
  it('aceita caminhos internos, com consulta e âncora', () => {
    expect(safeReturnPath('/minha-conta')).toBe('/minha-conta')
    expect(safeReturnPath('/agendar?dia=2026-12-01#topo')).toBe('/agendar?dia=2026-12-01#topo')
    expect(safeReturnPath('/')).toBe('/')
  })

  it.each([
    ['endereço sem esquema (//evil.com)', '//evil.com'],
    ['barra invertida (/\\evil.com)', '/\\evil.com'],
    ['barra invertida no meio', '/a\\evil.com'],
    ['barra e barra invertida', '/\\/evil.com'],
    ['URL absoluta https', 'https://evil.com'],
    ['URL absoluta http', 'http://evil.com/minha-conta'],
    ['esquema javascript', 'javascript:alert(1)'],
    ['esquema data', 'data:text/html,<script>alert(1)</script>'],
    ['sem barra inicial', 'minha-conta'],
    ['vazio', ''],
    ['só espaços', '   '],
    ['tabulação escondendo //', '/\t/evil.com'],
    ['quebra de linha escondendo //', '/\n/evil.com'],
    ['caractere de controle', '/minha-conta\u0000'],
  ])('recusa %s e usa o padrão', (_descricao, valor) => {
    expect(safeReturnPath(valor)).toBe(DEFAULT_RETURN_PATH)
  })

  it('recusa valores que não são texto', () => {
    expect(safeReturnPath(null)).toBe(DEFAULT_RETURN_PATH)
    expect(safeReturnPath(undefined)).toBe(DEFAULT_RETURN_PATH)
    expect(safeReturnPath(['/minha-conta'])).toBe(DEFAULT_RETURN_PATH)
  })

  it('usa o valor padrão informado', () => {
    expect(safeReturnPath('//evil.com', '/')).toBe('/')
  })

  it('o padrão é a área da conta', () => {
    expect(DEFAULT_RETURN_PATH).toBe('/minha-conta')
  })
})
