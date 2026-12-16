import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const tokens = read('./tokens.css')

/** Declarações de um bloco `seletor { ... }` de dois espaços de recuo, pelo seletor exato. */
function block(selector) {
  const start = tokens.indexOf(`\n  ${selector} {`)
  expect(start, `bloco ${selector}`).toBeGreaterThan(-1)
  const body = tokens.slice(tokens.indexOf('{', start) + 1, tokens.indexOf('\n  }', start))

  return new Map([...body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [name, value.replace(/\s+/g, ' ').trim()]))
}

const light = block("[data-surface='glass']")
const dark = block("html[data-theme='dark'] [data-surface='glass']")
const percent = (value) => Number.parseFloat(value)

// Pele clara de 2026-12-07 (docs/design-painel-administrativo.md, 17.12): luz e calor no fundo do
// claro, sem mudar um pixel do escuro.
describe('tema claro com luz dourada (17.12)', () => {
  const NEW_TOKENS = [
    '--gw-beam',
    '--gw-beam-soft',
    '--gw-beam-glow',
    '--gw-wash-top',
    '--gw-wash-bottom',
    '--gw-shell-mix',
    '--gw-panel-mix',
    '--gw-shell-sheen',
    '--gw-panel-sheen',
    '--gw-label',
  ]

  it.each(NEW_TOKENS)('%s existe no claro e o escuro o sobrescreve', (name) => {
    expect(light.has(name), `${name} no claro`).toBe(true)
    expect(dark.has(name), `${name} no escuro`).toBe(true)
  })

  it('o escuro mantém o que tinha: sem feixes, sem lavagem, sem reflexo, vidro a 30% e painel a 31%', () => {
    for (const name of ['--gw-beam', '--gw-beam-soft', '--gw-beam-glow', '--gw-wash-top', '--gw-wash-bottom']) {
      expect(dark.get(name), name).toBe('transparent')
    }
    expect(dark.get('--gw-shell-sheen')).toBe('none')
    expect(dark.get('--gw-panel-sheen')).toBe('none')
    expect(dark.get('--gw-shell-mix')).toBe('30%')
    expect(dark.get('--gw-panel-mix')).toBe('31%')
    expect(dark.get('--gw-label')).toBe('var(--gw-muted)')
  })

  it('no claro o cartão é mais opaco que o vidro, e o vidro mais que no escuro (o fundo dourado aparece e o cartão se destaca)', () => {
    expect(percent(light.get('--gw-panel-mix'))).toBeGreaterThan(percent(light.get('--gw-shell-mix')))
    expect(percent(light.get('--gw-shell-mix'))).toBeGreaterThan(percent(dark.get('--gw-shell-mix')))
  })

  it('o véu de marfim que chapava o fundo saiu: o véu do claro é de âmbar', () => {
    expect(light.get('--gw-shade')).toContain('var(--color-amber)')
    expect(light.get('--gw-shade')).not.toContain('var(--color-ivory)')
  })

  it('a cor de abertura do claro continua a do manifesto (a barra do celular não pisca)', () => {
    expect(read('../utils/theme.js')).toContain("light: '#D6C092'")
    expect(readFileSync(new URL('../../public/tema.js', import.meta.url), 'utf8')).toContain("'#D6C092'")
  })

  it('os feixes são uma camada estática: sem animação e sem desfoque', () => {
    const layout = read('./layout.css')
    const beams = layout.slice(layout.indexOf('::before {'))
    const rule = beams.slice(0, beams.indexOf('\n  }'))

    expect(rule).toContain('conic-gradient')
    expect(rule).not.toMatch(/animation|filter|blur/)
  })
})
