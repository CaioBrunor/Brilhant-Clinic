import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
const layerOrder = (text) => /@layer\s+([a-z-]+(?:\s*,\s*[a-z-]+)+)\s*;/.exec(text)?.[1].split(/\s*,\s*/)

// A primeira menção a uma camada fixa a posição dela. No build, o CSS do Button carrega antes
// do CSS principal: sem a ordem no index.html, os componentes perdiam para o reset.
describe('ordem das camadas de CSS', () => {
  const html = read('../../index.html')

  it('o index.html declara a mesma ordem do index.css', () => {
    expect(layerOrder(html)).toEqual(layerOrder(read('./index.css')))
  })

  it('a declaração vem antes de qualquer folha de estilo', () => {
    const declaration = html.indexOf('@layer')
    const firstStylesheet = html.search(/<link[^>]+rel="stylesheet"/)

    expect(declaration).toBeGreaterThan(-1)
    expect(firstStylesheet === -1 || declaration < firstStylesheet).toBe(true)
  })
})
