/*
 * Largura de um texto de eixo, para a calha do eixo Y não cortar "−R$ 12,5 mil" nem sobrar espaço
 * em "R$ 0". Mede de verdade no navegador (canvas, na fonte do eixo); onde não há canvas (os testes),
 * estima pela quantidade de caracteres. A fonte é a do sistema (a mesma de `.chart-axis__label`),
 * que já está disponível: não há fonte web para esperar.
 */
export const AXIS_FONT = "400 11px 'Segoe UI', system-ui, Arial, sans-serif"
const ESTIMATED_CHARACTER_WIDTH = 9
// O canvas não aplica `font-variant-numeric: tabular-nums`, e os algarismos tabulares podem ser mais
// largos: sem esta folga o rótulo mais largo do eixo podia ser cortado na borda esquerda do SVG.
const TABULAR_FIGURES_ALLOWANCE = 1.12

let context = null
// Sem canvas (ou sem contexto 2D) a resposta é a mesma para sempre: não recria o canvas a cada medida.
let unavailable = false

function getContext() {
  if (context || unavailable) {
    return context
  }

  if (typeof CanvasRenderingContext2D === 'undefined') {
    unavailable = true
    return null
  }

  context = document.createElement('canvas').getContext('2d')
  unavailable = context === null

  if (context) {
    context.font = AXIS_FONT
  }

  return context
}

/** Largura do texto em px. */
export function measureText(text) {
  const canvas = getContext()

  if (!canvas) {
    return text.length * ESTIMATED_CHARACTER_WIDTH
  }

  return canvas.measureText(text).width * TABULAR_FIGURES_ALLOWANCE
}
