import { useEffect, useState } from 'react'

/** Indica se a página foi rolada além do limite (em pixels). */
export function useScrolled(threshold = 8) {
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > threshold)

    update()
    window.addEventListener('scroll', update, { passive: true })

    return () => window.removeEventListener('scroll', update)
  }, [threshold])

  return scrolled
}
