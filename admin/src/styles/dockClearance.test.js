import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/*
 * QA manual 12.3, defeito M-2 (complemento de focusObscured.test.js): a folga que a rolagem reserva
 * para o dock flutuante nasce dos mesmos valores que o dock usa (altura do toque, respiro interno e
 * afastamento do fundo), sem número solto, e só vale na faixa em que o dock existe (acima de 700 px).
 * Análise estática do CSS: o resultado na tela só se confere no navegador.
 */
const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '')
const layout = read('./layout.css')
const dockCss = read('../components/Dock/Dock.css')

describe('folga do dock na rolagem do teclado', () => {
  it('o dock usa o afastamento e o respiro definidos em propriedades personalizadas', () => {
    expect(layout).toMatch(/--dock-offset:\s*19px/)
    expect(layout).toMatch(/--dock-padding:\s*5px/)
    expect(layout).toMatch(/\.dock\s*\{[^}]*inset-block-end:\s*var\(--dock-offset\)/)
    expect(dockCss).toMatch(/\.dock\s*\{[^}]*padding:\s*var\(--dock-padding\)/)
  })

  it('--dock-clearance é a altura do dock mais o afastamento mais uma folga, tudo por variáveis', () => {
    expect(layout).toMatch(/--dock-height:\s*calc\(var\(--size-touch\)\s*\+\s*2\s*\*\s*var\(--dock-padding\)\)/)
    expect(layout).toMatch(
      /--dock-clearance:\s*calc\(var\(--dock-height\)\s*\+\s*var\(--dock-offset\)\s*\+\s*var\(--space-3\)\)/,
    )
  })

  it('a raiz que rola (html) reserva a folga embaixo, só acima de 700 px', () => {
    const block = layout.match(/@media\s+not all and \(max-width:\s*43\.75rem\)\s*\{([\s\S]*?)\n {2}\}/)

    expect(block).not.toBeNull()
    expect(block[1]).toMatch(/html\s*\{[^}]*scroll-padding-bottom:\s*var\(--dock-clearance\)/)
  })

  it('fora dessa faixa (celular) a folga não é aplicada', () => {
    const outside = layout.replace(/@media\s+not all and \(max-width:\s*43\.75rem\)\s*\{[\s\S]*?\n {2}\}/, '')

    expect(outside).not.toMatch(/scroll-padding/)
  })
})
