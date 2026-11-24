import { useCallback, useSyncExternalStore } from 'react'

const hasMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'

/**
 * Acompanha uma media query, inclusive se ela mudar com a página aberta (girar o tablet,
 * redimensionar a janela). Sem matchMedia, devolve `fallback`.
 */
export function useMediaQuery(query, fallback = false) {
  const subscribe = useCallback(
    (onChange) => {
      if (!hasMatchMedia()) {
        return () => {}
      }

      const list = window.matchMedia(query)
      list.addEventListener?.('change', onChange)

      return () => list.removeEventListener?.('change', onChange)
    },
    [query],
  )

  const getSnapshot = () => (hasMatchMedia() ? window.matchMedia(query).matches : fallback)

  return useSyncExternalStore(subscribe, getSnapshot, () => fallback)
}
