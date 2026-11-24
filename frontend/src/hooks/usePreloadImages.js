import { useEffect } from 'react'

/**
 * Pré-carrega `urls` quando o elemento de `targetRef` chega perto da tela
 * (a 600 px de distância), uma única vez. Sem IntersectionObserver, carrega
 * logo na montagem. `urls` deve ser uma lista estável (fora do componente).
 */
export function usePreloadImages(urls, targetRef) {
  useEffect(() => {
    function load() {
      for (const url of urls) {
        new Image().src = url
      }
    }

    if (typeof IntersectionObserver !== 'function') {
      load()

      return undefined
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          load()
          observer.disconnect()
        }
      },
      { rootMargin: '600px 0px' },
    )
    observer.observe(targetRef.current)

    return () => observer.disconnect()
  }, [urls, targetRef])
}
