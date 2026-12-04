import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const layerOrder = (text) =>
  /@layer\s+([a-z-]+(?:\s*,\s*[a-z-]+)+)\s*;/.exec(text)?.[1].split(/\s*,\s*/)

// A primeira menção a uma camada fixa a posição dela. No build, o CSS de um componente carrega
// antes do CSS principal: sem a ordem no index.html, os componentes perdiam para o reset.
// Desde 2026-11-30 (F4) a declaração fica em public/camadas.css, ligado pelo index.html: um <style>
// inline seria bloqueado pela CSP de produção (`style-src 'self'`).
describe('ordem das camadas de CSS', () => {
  const html = read('../../index.html')

  it('public/camadas.css declara a mesma ordem do index.css', () => {
    expect(layerOrder(read('../../public/camadas.css'))).toEqual(layerOrder(read('./index.css')))
  })

  it('o index.html liga o camadas.css antes de qualquer outra folha de estilo', () => {
    const firstStylesheet = /<link[^>]+rel="stylesheet"[^>]*>/.exec(html)?.[0]

    expect(firstStylesheet).toContain('href="/camadas.css"')
  })

  it('o index.html não tem <style> inline (a CSP de produção o bloquearia)', () => {
    expect(html).not.toMatch(/<style[\s>]/)
  })
})

// O tema escuro vale desde a primeira pintura: o script síncrono vem antes de qualquer CSS.
describe('tema no index.html', () => {
  const html = read('../../index.html')

  it('aplica o tema por um script síncrono de arquivo, antes da primeira folha de estilo', () => {
    const script = /<script src="\/tema\.js"><\/script>/.exec(html)
    const firstStylesheet = html.search(/<link[^>]+rel="stylesheet"/)

    expect(script).not.toBeNull()
    expect(script.index).toBeLessThan(firstStylesheet)
  })

  it('declara os dois esquemas de cor', () => {
    expect(html).toContain('<meta name="color-scheme" content="light dark" />')
  })
})

// Sem estes imports o vidro e a caixa dos campos somem em silêncio: nenhum componente os importa.
describe('folhas globais do index.css', () => {
  const index = read('./index.css')

  it.each(['glass.css', 'fields.css'])('importa %s', (file) => {
    expect(index).toContain(`@import './${file}';`)
  })
})
