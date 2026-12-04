import { setupContent } from '../../content/auth.js'
import './StepProgress.css'

/**
 * "Passo 2 de 4" em texto, com uma barra de segmentos só de enfeite (`aria-hidden`): o passo é
 * dito por escrito, nunca só pela barra.
 */
export function StepProgress({ current, total }) {
  return (
    <div className="step-progress">
      <p className="step-progress__text">{setupContent.step(current, total)}</p>
      <div className="step-progress__bar" aria-hidden="true">
        {Array.from({ length: total }, (_, index) => (
          <span
            key={index}
            className={index < current ? 'step-progress__segment step-progress__segment--done' : 'step-progress__segment'}
          />
        ))}
      </div>
    </div>
  )
}
