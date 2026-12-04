import { agendaContent } from '../../content/agenda.js'
import { needsAction } from '../../utils/agendaDay.js'
import { formatTimeRange } from '../../utils/clinicDate.js'
import { formatPhone } from '../../utils/phone.js'
import { OriginBadge } from '../OriginBadge/OriginBadge.jsx'
import { StatusChip } from '../StatusChip/StatusChip.jsx'
import './AppointmentRow.css'

/**
 * Linha de consulta da agenda no celular (docs/design-painel-administrativo.md, 6.8): um `<li>`
 * com um único botão que ocupa a linha inteira e abre o detalhe. O nome acessível é o texto visível
 * da linha mais "Abrir detalhes" (um texto oculto no fim), sem `aria-label` que o contradiga. O filete à esquerda marca o
 * que precisa de decisão (o chip repete a informação em texto). O telefone não é link aqui, para
 * não haver alvo dentro de alvo: "Ligar" e "WhatsApp" ficam no detalhe.
 */
export function AppointmentRow({ appointment, onOpen }) {
  const attention = needsAction(appointment)
  const awaitingOutcome = appointment.status === 'CONFIRMED' && attention
  const offsite = appointment.source === 'OFFSITE'

  return (
    <li className="appointment-row" data-attention={attention ? 'true' : undefined}>
      <button type="button" className="appointment-row__button" onClick={() => onOpen(appointment)}>
        <span className="appointment-row__top">
          <span className="appointment-row__time">{formatTimeRange(appointment.startsAt, appointment.endsAt)}</span>
          <StatusChip status={appointment.status} awaitingOutcome={awaitingOutcome} />
        </span>
        <span className="appointment-row__name">{appointment.patient.name}</span>
        <span className="appointment-row__meta">
          {formatPhone(appointment.patient.phone)} · {appointment.service.name}
        </span>
        {offsite && <OriginBadge />}
        <span className="visually-hidden">. {agendaContent.rowAction}</span>
      </button>
    </li>
  )
}
