import { useEffect } from 'react'
import { moveFocusWithArrows } from '../utils/arrowKeys.js'

/**
 * Teclado de uma barra de navegação (docs/design-painel-administrativo.md, 0.9): as setas, `Home` e
 * `End` movem o foco entre os links e botões do elemento de `ref`. O ouvinte é nativo (e não um
 * `onKeyDown` no `<nav>`, que não é um elemento interativo), como o fundo da `Sheet`.
 */
export function useArrowNavigation(ref, orientation) {
  useEffect(() => {
    const element = ref.current
    const onKeyDown = (event) => moveFocusWithArrows(event, orientation)
    element.addEventListener('keydown', onKeyDown)

    return () => element.removeEventListener('keydown', onKeyDown)
  }, [ref, orientation])
}
