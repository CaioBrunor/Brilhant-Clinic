import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')

const withoutComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '')
const normalize = (value) => value.replace(/\s+/g, ' ').trim()

// Só o bloco `:root`: os tokens por superfície (`data-surface`) têm os mesmos nomes no site e no
// painel, com valores próprios de cada um.
function declarations(css) {
  const root = /:root\s*\{([^}]*)\}/.exec(withoutComments(css))?.[1] ?? ''

  return new Map(
    [...root.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(([, name, value]) => [
      name,
      normalize(value),
    ]),
  )
}

const siteCss = read('../../../frontend/src/styles/tokens.css')
const adminCss = read('./tokens.css')
const site = declarations(siteCss)
const admin = declarations(adminCss)
const shared = [...admin].filter(([name]) => site.has(name))

const hexColors = (css) =>
  new Set(withoutComments(css).match(/#[0-9a-f]{3,8}\b/gi)?.map((color) => color.toLowerCase()))

// A marca não pode se separar em silêncio: um valor copiado do site continua igual.
describe('tokens do painel e do site', () => {
  it('copia um núcleo grande do site (o teste não passa por estar vazio)', () => {
    expect(shared.length).toBeGreaterThan(50)
  })

  it.each(shared)('%s tem o mesmo valor nos dois arquivos', (name, value) => {
    expect(value).toBe(site.get(name))
  })

  it('só usa cores hexadecimais que já existem no site', () => {
    const siteColors = hexColors(siteCss)

    for (const color of hexColors(adminCss)) {
      expect(siteColors.has(color), `${color} não existe no site`).toBe(true)
    }
  })

  it('não leva tokens do hero, do calendário nem da área do paciente', () => {
    for (const name of admin.keys()) {
      expect(name).not.toMatch(
        /^--(color-hero|color-sunbeam|color-champagne-[45]|gradient-gold|ring|patient|panel|slot|glass-(border-dim|hover|icon|label)$)/,
      )
    }
  })

  // O passe visual de 2026-11-27 trouxe estes 15 tokens do site: ninguém apaga um sem querer.
  it.each([
    '--color-gold-light',
    '--color-gold',
    '--text-page-title',
    '--tracking-label',
    '--glass-fill',
    '--glass-fill-strong',
    '--glass-fill-dim',
    '--glass-border',
    '--glass-divider',
    '--glass-hover-soft',
    '--glass-blur',
    '--glass-shadow',
    '--radius-glass',
    '--radius-xl',
    '--gradient-day',
  ])('tem o token %s do site', (name) => {
    expect(admin.has(name)).toBe(true)
  })

  it('usa o desfoque de 24px no primeiro bloco :root (o celular reduz em outro bloco)', () => {
    expect(admin.get('--glass-blur')).toBe('24px')
  })

  it('usa o desfoque do vidro do site também no celular (o segundo bloco :root, no @media)', () => {
    const mobile = (css) =>
      /@media\s*\(max-width:\s*47\.9375rem\)\s*\{\s*:root\s*\{([^}]*)\}/.exec(withoutComments(css))?.[1]

    expect(mobile(siteCss), 'o site perdeu o bloco de celular').toBeTruthy()
    expect(normalize(mobile(adminCss) ?? '')).toBe(normalize(mobile(siteCss) ?? ''))
  })
})

// O painel tem uma superfície escura só, a do `[data-surface='dark']` do site: os tokens marcados
// "site" na seção 2 da spec têm o mesmo valor nos dois.
describe('superfície escura do painel e do site', () => {
  const SHARED = [
    '--surface',
    '--text',
    '--text-muted',
    '--heading',
    '--accent',
    '--border',
    '--border-strong',
    '--focus-ring',
    '--button-ink',
  ]

  // Junta as declarações dos blocos cujo seletor menciona a superfície.
  function surface(css, name) {
    const found = new Map()

    for (const [, selector, body] of withoutComments(css).matchAll(/([^{}]*\[data-surface[^{}]*)\{([^}]*)\}/g)) {
      if (selector.includes(`[data-surface='${name}']`)) {
        for (const [, token, value] of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) {
          found.set(token, normalize(value))
        }
      }
    }

    return found
  }

  const siteDark = surface(siteCss, 'dark')
  const adminWork = surface(adminCss, 'work')

  it.each(SHARED)('%s tem o mesmo valor que o [data-surface="dark"] do site', (token) => {
    expect(siteDark.has(token), `${token} não existe na superfície do site`).toBe(true)
    expect(adminWork.get(token)).toBe(siteDark.get(token))
  })

  it.each(['work', 'nav', 'brand'])('o nome %s resolve para o mesmo conjunto de tokens', (name) => {
    expect(surface(adminCss, name)).toEqual(adminWork)
  })
})
