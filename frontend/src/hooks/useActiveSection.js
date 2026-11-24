import { useEffect, useState } from 'react'

/*
 * Faixa fina no meio da janela: a seção que a cruza é a "ativa". Com a faixa
 * estreita, só uma seção a cruza de cada vez.
 */
const READING_LINE = '-45% 0px -54% 0px'

/**
 * Id da seção visível durante a rolagem, ou null fora da página inicial.
 * `enabled` desliga a observação (ex.: em outras rotas, sem essas seções).
 */
export function useActiveSection(ids, enabled) {
  const [activeId, setActiveId] = useState(null)

  useEffect(() => {
    if (!enabled || typeof IntersectionObserver !== 'function') {
      return undefined
    }

    const sections = ids.map((id) => document.getElementById(id)).filter(Boolean)
    if (sections.length === 0) {
      return undefined
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.find((entry) => entry.isIntersecting)
        if (visible) {
          setActiveId(visible.target.id)
        }
      },
      { rootMargin: READING_LINE },
    )
    sections.forEach((section) => observer.observe(section))

    return () => observer.disconnect()
  }, [ids, enabled])

  return enabled ? activeId : null
}
