import { useEffect, useRef } from 'react'
import { createGlowTracker } from './glowTracker.js'
import './GlowCard.css'

let tracker = null

// Criado no primeiro uso: o módulo também é importado em testes sem `document`.
function getTracker() {
  tracker ??= createGlowTracker({
    target: document,
    viewport: () => ({ width: window.innerWidth, height: window.innerHeight }),
    requestFrame: (callback) => requestAnimationFrame(callback),
    cancelFrame: (id) => cancelAnimationFrame(id),
    // Uma margem acende o halo de quem está prestes a entrar na tela.
    createObserver:
      typeof IntersectionObserver === 'function'
        ? (callback) => new IntersectionObserver(callback, { rootMargin: '120px' })
        : null,
  })

  return tracker
}

/**
 * Card com brilho dourado que segue o ponteiro (borda e halo externo).
 * Aceita `as` para trocar o elemento e repassa o resto das propriedades
 * (role, id, aria-*, tabIndex) para ele.
 */
export function GlowCard({ as: Tag = 'div', className, children, ...rest }) {
  const cardRef = useRef(null)

  useEffect(() => getTracker().attach(cardRef.current), [])

  return (
    <Tag
      ref={cardRef}
      className={['glow-card', className].filter(Boolean).join(' ')}
      {...rest}
    >
      <span className="glow-card__halo" aria-hidden="true" />
      {children}
    </Tag>
  )
}
