import { readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

const SRC = fileURLToPath(new URL('..', import.meta.url))
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const withoutComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '')

const tokens = withoutComments(read('./tokens.css'))

/** Declarações de um bloco, pelo seletor exato. */
function block(css, selector) {
  const start = css.indexOf(`${selector} {`)
  expect(start, `bloco ${selector}`).toBeGreaterThan(-1)
  const body = css.slice(css.indexOf('{', start) + 1, css.indexOf('\n  }', start))

  return new Map([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name, value.replace(/\s+/g, ' ').trim()]))
}

const light = block(tokens, "[data-surface='glass']")
const dark = block(tokens, "html[data-theme='dark'] [data-surface='glass']")
const darkRoot = block(tokens, "html[data-theme='dark']")

function jsxFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)

    if (statSync(path).isDirectory()) {
      return jsxFiles(path)
    }

    return name.endsWith('.jsx') && !name.endsWith('.test.jsx') ? [path] : []
  })
}

function cssFiles(directory) {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name)

    if (statSync(path).isDirectory()) {
      return cssFiles(path)
    }

    return name.endsWith('.css') ? [path] : []
  })
}

describe('tokens do tema escuro', () => {
  it('o claro ganhou os tokens que o escuro precisa trocar, com o valor de antes', () => {
    expect(light.get('--gw-tint-amount')).toBe('12%')
    expect(light.get('--gw-ring-gap')).toBe('var(--gw-highlight)')
    expect(light.get('--gw-on-accent')).toBe('var(--gw-brand-ink)')
    expect(light.get('--gw-option')).toBe('var(--color-ivory)')
    for (const name of ['--gw-spot-1', '--gw-spot-2', '--gw-spot-3', '--gw-spot-4', '--gw-outline', '--gw-placeholder', '--gw-field-focus', '--gw-skeleton', '--gw-toast-icon']) {
      expect(light.has(name), name).toBe(true)
    }
  })

  it('o escuro só sobrescreve nomes que o claro declara', () => {
    for (const name of dark.keys()) {
      expect(light.has(name) || name === '--alert' || name === '--border-field-hover', name).toBe(true)
    }
  })

  it('o escuro troca as superfícies, a tinta e o acento', () => {
    expect(dark.get('--gw-background')).toBe('var(--color-espresso-900)')
    expect(dark.get('--gw-surface')).toBe('var(--color-mocha-700)')
    expect(dark.get('--gw-panel')).toBe('var(--color-mocha)')
    expect(dark.get('--gw-ink')).toBe('var(--color-ivory)')
    expect(dark.get('--gw-button')).toBe('var(--color-champagne)')
  })

  it('o escuro não usa nenhuma cor hexadecimal nova: só tokens e color-mix da marca', () => {
    for (const [name, value] of [...dark, ...darkRoot]) {
      expect(value, name).not.toMatch(/#[0-9a-f]{3,8}\b/i)
    }
  })

  it('os gráficos de Vendas têm série própria no escuro, só com var() e color-mix', () => {
    for (const name of ['--chart-revenue', '--chart-expense', '--chart-profit', '--chart-profit-wash', '--chart-grid', '--chart-baseline', '--chart-band', '--chart-ring']) {
      expect(darkRoot.get(name), name).toMatch(/^(var\(|color-mix\()/)
    }
  })

  it('o estado "Confirmada" segue o único verde, e os de agenda o cinza', () => {
    expect(darkRoot.get('--status-confirmed')).toBe('var(--color-emerald)')
    expect(darkRoot.get('--status-inactive')).toContain('var(--color-gray)')
  })

  it('declara o esquema de cor escuro (barras de rolagem e controles nativos)', () => {
    expect(dark.get('color-scheme')).toBeUndefined()
    expect(tokens).toMatch(/html\[data-theme='dark'\] \[data-surface='glass'\] \{[^}]*color-scheme: dark;/)
    expect(tokens).toMatch(/html\[data-theme='dark'\] \{[^}]*color-scheme: dark;/)
  })

  it('o botão de tema tem os seis tokens de medida, e o celular os troca', () => {
    for (const name of ['--gw-switch-w', '--gw-switch-h', '--gw-switch-thumb', '--gw-switch-pad', '--gw-switch-travel', '--gw-switch-icon']) {
      expect(light.has(name), name).toBe(true)
    }
    expect(light.get('--gw-switch-w')).toBe('68px')
    expect(tokens).toMatch(/@media \(max-width: 43\.75rem\) \{\s*\[data-surface='glass'\] \{[^}]*--gw-switch-w: 56px;/)
  })

  it('a base também troca a cor do <html> no escuro (a camada base vence a tokens)', () => {
    const base = withoutComments(read('./base.css'))

    expect(base).toMatch(/html\[data-theme='dark'\] \{[^}]*color-scheme: dark;[^}]*background-color: var\(--color-espresso-900\)/)
  })

  it('nenhum CSS de componente repete as cores da marca: elas vêm dos tokens do tema', () => {
    const allowed = /tokens\.css$|BlockStrip\.css$|ThemeSwitch\.css$|Button\.css$|base\.css$/
    const offenders = cssFiles(SRC)
      .filter((file) => !allowed.test(file))
      .filter((file) => /--color-(champagne|ivory|espresso|amber|mocha|gold)/.test(withoutComments(readFileSync(file, 'utf8'))))

    expect(offenders).toEqual([])
  })
})

describe('grade de cartões (grid.css)', () => {
  const grid = withoutComments(read('./grid.css'))

  it('é uma só regra, na camada de layout, importada pelo index.css', () => {
    expect(grid).toContain('@layer layout')
    expect(read('./index.css')).toContain("@import './grid.css';")
  })

  it('usa o mínimo e o máximo de colunas dos tokens e o espaço entre painéis', () => {
    expect(grid).toContain('var(--gw-card-min)')
    expect(grid).toContain('var(--gw-card-cols)')
    expect(grid).toContain('gap: var(--gw-gap)')
    expect(light.get('--gw-card-min')).toBe('20rem')
    expect(light.get('--gw-card-cols')).toBe('3')
  })

  it('não reordena: sem order, grid-auto-flow nem coluna numérica nos cartões', () => {
    expect(grid).not.toMatch(/\border\s*:/)
    expect(grid).not.toMatch(/grid-auto-flow/)
    expect(grid).not.toMatch(/grid-row\s*:/)
    // A única coluna fixa é a linha inteira, que não troca a posição de ninguém.
    expect([...grid.matchAll(/grid-column\s*:\s*([^;]+);/g)].map(([, value]) => value.trim())).toEqual(['1 / -1'])
  })

  it('tem a variante de mesma altura e a de linha inteira', () => {
    expect(grid).toMatch(/\.card-grid--even\s*\{\s*align-items:\s*stretch/)
    expect(grid).toMatch(/\.card-grid > \.card-grid__wide\s*\{\s*grid-column:\s*1 \/ -1/)
  })

  it.each(['pages/Account/AccountPage.css', 'pages/Stock/StockPage.css', 'pages/Team/TeamPage.css', 'pages/Blocks/BlocksPage.css'])(
    '%s não prende mais a página numa coluna de 48 rem',
    (file) => {
      expect(withoutComments(read(`../${file}`))).not.toMatch(/max-width:\s*48rem/)
    },
  )

  it('o formulário de Minha conta ocupa a largura do cartão (sem os 26 rem de antes)', () => {
    expect(withoutComments(read('../components/AccountSection/AccountSection.css'))).not.toMatch(/26rem/)
  })

  it('Pedidos e Indicadores trocam só o mínimo e o máximo de colunas, não repetem a grade', () => {
    const requests = withoutComments(read('../pages/Requests/RequestsPage.css'))
    const indicators = withoutComments(read('../pages/Indicators/IndicatorsPage.css'))

    expect(requests).toContain('--gw-card-min: 24rem')
    expect(indicators).toContain('--gw-card-min: var(--kpi-min)')
    expect(indicators).toContain('--gw-card-cols: 4')
    const rule = (css, selector) => new RegExp(`${selector} \\{([^}]*)\\}`).exec(css)?.[1] ?? ''

    expect(rule(requests, '\\.requests-page__grid')).not.toContain('grid-template-columns')
    expect(rule(indicators, '\\.indicators-page__grid')).not.toContain('grid-template-columns')
  })

  it('as telas só trocam o mínimo e as colunas; o espaçamento é o da grade', () => {
    for (const file of ['pages/Stock/StockPage.css', 'pages/Team/TeamPage.css', 'pages/Blocks/BlocksPage.css']) {
      expect(withoutComments(read(`../${file}`)), file).not.toMatch(/__list[^{]*\{[^}]*display:\s*grid/)
    }
  })

  it('a linha de Estoque ajusta os botões pela largura do cartão (container query), não da tela', () => {
    const row = withoutComments(read('../components/StockRow/StockRow.css'))

    expect(row).toContain('container-type: inline-size')
    expect(row).toContain('@container (min-width: 28rem)')
    expect(row).not.toContain('@media (min-width: 48rem)')
  })

  it('Configurações vira duas colunas a partir de 78 rem, com título e avisos na linha inteira', () => {
    const page = withoutComments(read('../pages/Settings/SettingsPage.css'))

    expect(page).toContain('@media (min-width: 78rem)')
    expect(page).toContain('grid-template-columns: minmax(0, 1fr) minmax(0, 40rem)')
    expect(page).toMatch(/:not\(\.settings-page__section\)\s*\{\s*grid-column:\s*1 \/ -1/)
  })

  it('toda lista (<ul>) na grade declara role="list": o Safari com VoiceOver perde a semântica de list-style: none', () => {
    const files = jsxFiles(SRC)
    const lists = files.flatMap((file) =>
      [...readFileSync(file, 'utf8').matchAll(/<ul[^>]*card-grid[^>]*>/g)].map(([tag]) => ({ file, tag })),
    )

    expect(lists.length).toBeGreaterThanOrEqual(5)
    expect(lists.filter(({ tag }) => !tag.includes('role="list"'))).toEqual([])
  })

  it('o dock não leva mais a folga extra, e o fim da página é de 24 px', () => {
    expect(withoutComments(read('./layout.css'))).toMatch(/\.dock \{[^}]*margin-block-start: 0;/)
    expect(light.get('--gw-root-pad-bottom')).toBe('24px')
  })
})
