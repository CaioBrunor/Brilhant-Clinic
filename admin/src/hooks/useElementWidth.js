import { useLayoutEffect, useRef, useState } from 'react'

/** Largura de partida: a usada antes da primeira medida e onde não há ResizeObserver (testes). */
export const FALLBACK_WIDTH = 640

/**
 * Mede a largura de um elemento e a acompanha. O SVG dos gráficos usa a largura medida (sem
 * `viewBox` esticado), para o texto nunca encolher. Devolve [ref, largura].
 */
export function useElementWidth() {
  const ref = useRef(null)
  const [width, setWidth] = useState(FALLBACK_WIDTH)

  useLayoutEffect(() => {
    const element = ref.current

    if (!element || typeof ResizeObserver === 'undefined') {
      return undefined
    }

    const observer = new ResizeObserver(([entry]) => {
      const measured = Math.round(entry.contentRect.width)

      // Elemento escondido mede 0: mantém a última largura boa.
      if (measured > 0) {
        setWidth(measured)
      }
    })
    observer.observe(element)

    return () => observer.disconnect()
  }, [])

  return [ref, width]
}
