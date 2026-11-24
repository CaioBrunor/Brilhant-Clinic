const STEP_MS = 90

/**
 * Propriedades de um elemento revelado ao rolar (ver hooks/useReveal.js).
 * `kind`: 'up', 'left', 'right' ou 'scale'. `step` escalona o atraso entre
 * elementos vizinhos. O estilo inline só leva o atraso, que é uma variável CSS.
 */
export function revealProps(kind, step = 0) {
  return {
    'data-reveal': kind,
    style: { '--reveal-delay': `${step * STEP_MS}ms` },
  }
}
