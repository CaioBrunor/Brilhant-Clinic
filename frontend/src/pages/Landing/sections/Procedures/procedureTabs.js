/*
 * Estado das abas de procedimentos.
 *
 * - `index`: procedimento mostrado no card.
 * - `autoplay`: o card troca sozinho até o usuário interagir.
 * - `restartToken`: sobe quando o usuário escolhe outro item, para reiniciar o
 *   ciclo de animação. A troca automática não o altera: ela acontece durante
 *   a pausa do ciclo, que segue sem reinício.
 */
export const initialTabsState = { index: 0, autoplay: true, restartToken: 0 }

export function tabsReducer(state, action) {
  if (action.type === 'advance') {
    if (!state.autoplay) {
      return state
    }

    return { ...state, index: (state.index + 1) % action.count }
  }

  // action.type === 'select'
  if (action.index === state.index) {
    return state.autoplay ? { ...state, autoplay: false } : state
  }

  return { index: action.index, autoplay: false, restartToken: state.restartToken + 1 }
}

/** Índice para onde a tecla move o foco, ou null se a tecla não navega entre abas. */
export function nextIndexForKey(key, index, count) {
  switch (key) {
    case 'ArrowDown':
    case 'ArrowRight':
      return (index + 1) % count
    case 'ArrowUp':
    case 'ArrowLeft':
      return (index - 1 + count) % count
    case 'Home':
      return 0
    case 'End':
      return count - 1
    default:
      return null
  }
}
