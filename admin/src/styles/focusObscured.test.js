import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/*
 * QA manual 12.3 (2026-12-04), defeito M-2 (WCAG 2.2, critério 2.4.11, foco não encoberto):
 * o dock é `position: sticky` embaixo e flutua sobre o conteúdo. Com o teclado, o navegador só rola
 * a página até o elemento focado ficar dentro da janela; como o dock está dentro da janela, o botão
 * ("Confirmar" e "Recusar" nos Pedidos a 768 e a 1024 px, "Apagar" no Financeiro) fica atrás dele.
 * A correção é reservar a faixa do dock: `scroll-padding-bottom` na raiz que rola
 * (ou `scroll-margin-bottom` nos controles focáveis).
 *
 * É análise estática do CSS: o layout real (e o foco sob o dock) só aparece num navegador.
 */
const root = new URL('../', import.meta.url)

function cssFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const next = new URL(entry.name + (entry.isDirectory() ? '/' : ''), dir)
    if (entry.isDirectory()) return cssFiles(next)
    return entry.name.endsWith('.css') ? [next] : []
  })
}

const css = cssFiles(root)
  .map((file) => readFileSync(file, 'utf8'))
  .join('\n')
  .replace(/\/\*[\s\S]*?\*\//g, '')

describe('foco do teclado e o dock fixo embaixo', () => {
  it('premissa: o dock gruda embaixo da janela (sticky) e cobre o conteúdo que rola por baixo', () => {
    expect(css).toMatch(/\.dock\s*\{[^}]*position:\s*sticky/)
    expect(css).toMatch(/\.dock\s*\{[^}]*(bottom|inset-block-end):/)
  })

  it('reserva a faixa do dock para o foco do teclado (scroll-padding-bottom ou scroll-margin-bottom)', () => {
    expect(css).toMatch(/scroll-(padding|margin)(-bottom)?\s*:/)
  })
})
