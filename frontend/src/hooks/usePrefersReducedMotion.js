import { useSyncExternalStore } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

const hasMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function'

function subscribe(onChange) {
  if (!hasMatchMedia()) {
    return () => {}
  }

  const query = window.matchMedia(QUERY)
  query.addEventListener('change', onChange)

  return () => query.removeEventListener('change', onChange)
}

function getSnapshot() {
  return hasMatchMedia() && window.matchMedia(QUERY).matches
}

/** Acompanha a preferência do sistema por menos movimento, inclusive se mudar com a página aberta. */
export function usePrefersReducedMotion() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false)
}
