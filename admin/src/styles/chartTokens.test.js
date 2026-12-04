import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const root = /:root\s*\{([^}]*)\}/.exec(css)?.[1] ?? ''
const frontend = readFileSync(new URL('../../../frontend/src/styles/tokens.css', import.meta.url), 'utf8')

// Os 8 tokens dos gráficos de Vendas (docs/design-painel-administrativo.md, 14.5) ficam no primeiro
// bloco `:root`, que é o que tokens.test.js compara com o site. Nenhum existe no site.
describe('tokens dos gráficos de Vendas', () => {
  it.each([
    '--chart-revenue',
    '--chart-expense',
    '--chart-profit',
    '--chart-profit-wash',
    '--chart-grid',
    '--chart-baseline',
    '--chart-band',
    '--chart-ring',
  ])('%s está no primeiro bloco :root e não existe no site', (name) => {
    expect(root).toContain(`${name}:`)
    expect(frontend).not.toContain(name)
  })

  it('só usam tokens da marca (nenhuma cor hexadecimal nova)', () => {
    const chart = [...root.matchAll(/--chart-[\w-]+\s*:\s*([^;]+);/g)].map(([, value]) => value)

    expect(chart).toHaveLength(8)
    for (const value of chart) {
      expect(value).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    }
  })
})
