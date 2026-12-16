// Posição do divisor em porcentagem da largura: 0 = borda esquerda, 100 = borda direita.
// 100 mostra só o "antes" e 0 mostra só o "depois".
export const MIN_POSITION = 0
export const MAX_POSITION = 100

const STEP = 2
const LARGE_STEP = 10

export function clampPosition(value) {
  return Math.min(MAX_POSITION, Math.max(MIN_POSITION, value))
}

/**
 * Converte a coordenada horizontal do ponteiro em porcentagem da largura da moldura.
 * Não limita o resultado: o arraste usa o excesso além das bordas para o efeito elástico.
 * A moldura precisa ter largura (o controlador ignora o ponteiro enquanto ela não tiver).
 */
export function pointerPercent(clientX, { left, width }) {
  return ((clientX - left) / width) * 100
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
