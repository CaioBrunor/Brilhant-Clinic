// Posição do divisor em porcentagem da largura: 0 = borda esquerda, 100 = borda direita.
export const MIN_POSITION = 0
export const MAX_POSITION = 100

const STEP = 2
const LARGE_STEP = 10

export function clampPosition(value) {
  return Math.min(MAX_POSITION, Math.max(MIN_POSITION, value))
}

/**
 * Converte a coordenada horizontal do ponteiro em posição do divisor.
 * Retorna null enquanto a moldura não tiver largura (ainda não renderizada).
 */
export function positionFromPointer(clientX, { left, width }) {
  if (width <= 0) {
    return null
  }

  return clampPosition(((clientX - left) / width) * 100)
}

/**
 * Nova posição para uma tecla do padrão de slider (WAI-ARIA).
 * Retorna null quando a tecla não controla o divisor.
 */
export function positionFromKey(key, current, { large = false } = {}) {
  const step = large ? LARGE_STEP : STEP

  switch (key) {
    case 'ArrowRight':
    case 'ArrowUp':
      return clampPosition(current + step)
    case 'ArrowLeft':
    case 'ArrowDown':
      return clampPosition(current - step)
    case 'PageUp':
      return clampPosition(current + LARGE_STEP)
    case 'PageDown':
      return clampPosition(current - LARGE_STEP)
    case 'Home':
      return MIN_POSITION
    case 'End':
      return MAX_POSITION
    default:
      return null
  }
}
