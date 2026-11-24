import { useLayoutEffect } from 'react'
import '../styles/reveal.css'
import { usePrefersReducedMotion } from './usePrefersReducedMotion.js'

/**
 * Revela ao rolar os elementos `[data-reveal]` dentro de `rootRef`.
 *
 * Só o que este hook marca como pendente fica escondido: sem JavaScript, sem
 * IntersectionObserver ou com movimento reduzido, tudo continua visível. A
 * marcação acontece antes da pintura, então não há piscada.
 */
export function useReveal(rootRef) {
  const reducedMotion = usePrefersReducedMotion()

  useLayoutEffect(() => {
    const root = rootRef.current

    if (!root || reducedMotion || typeof IntersectionObserver !== 'function') {
      return undefined
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.dataset.revealState = 'shown'
            observer.unobserve(entry.target)
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -6% 0px' },
    )

    for (const element of root.querySelectorAll('[data-reveal]')) {
      if (element.dataset.revealState !== 'shown') {
        element.dataset.revealState = 'pending'
        observer.observe(element)
      }
    }

    return () => observer.disconnect()
  }, [rootRef, reducedMotion])
}
