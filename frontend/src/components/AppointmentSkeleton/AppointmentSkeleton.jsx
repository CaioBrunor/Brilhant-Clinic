import './AppointmentSkeleton.css'

const CARDS = 2

/**
 * Esqueleto das listas de consultas (Minha agenda e Histórico): dois cartões com a forma do
 * AppointmentCard. É decorativo; quem o usa diz o que carrega num <output> oculto.
 */
export function AppointmentSkeleton() {
  return (
    <ul className="appointment-skeleton skeleton-group" role="list" aria-hidden="true">
      {Array.from({ length: CARDS }, (_, index) => (
        <li key={index} className="appointment-skeleton__card">
          <span className="skeleton appointment-skeleton__date" />
          <span className="skeleton appointment-skeleton__line appointment-skeleton__line--long" />
          <span className="skeleton appointment-skeleton__line" />
        </li>
      ))}
    </ul>
  )
}
