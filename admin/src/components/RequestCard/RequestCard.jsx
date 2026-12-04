import { originContent, requestsContent } from '../../content/agenda.js'
import { dayKeyOf, formatDayMonthTime, formatShortDay, formatTimeRange } from '../../utils/clinicDate.js'
import { needsAction } from '../../utils/agendaDay.js'
import { AppointmentActions } from '../AppointmentActions/AppointmentActions.jsx'
import { ContactButtons } from '../ContactButtons/ContactButtons.jsx'
import { StatusChip } from '../StatusChip/StatusChip.jsx'
import './RequestCard.css'

// As ações de cada grupo (as da recepção e as da proprietária são diferentes no segundo).
const GROUP_ACTIONS = {
  requested: ['confirm', 'decline'],
  pendingApproval: { OWNER: ['approve', 'reject'], RECEPTION: ['withdraw'] },
  awaitingOutcome: ['complete', 'noShow'],
}

const CREATED_LABELS = {
  requested: requestsContent.groups.requested.createdLabel,
  pendingApproval: requestsContent.groups.pendingApproval.createdLabel,
}

/**
 * Cartão de um pedido na tela Pedidos (docs/design-painel-administrativo.md, 6.14): dia e hora,
 * estado, paciente, contato, procedimento, quando chegou e as ações do grupo. Diferente da linha da
 * agenda, não é um botão: tudo o que precisa para decidir está à vista. `group`: 'requested'
 * (pedidos do site), 'pendingApproval' (registros por fora aguardando a proprietária) ou
 * 'awaitingOutcome' (consulta que terminou e não tem resultado).
 */
export function RequestCard({ group, appointment, staffRole, onDone, onConflict }) {
  const only = GROUP_ACTIONS[group]?.[staffRole] ?? GROUP_ACTIONS[group]
  const createdLabel = CREATED_LABELS[group]
  const awaitingOutcome = group === 'awaitingOutcome' || (appointment.status === 'CONFIRMED' && needsAction(appointment))

  return (
    <article className="request-card" data-attention="true">
      <header className="request-card__header">
        <p className="request-card__when">
          {formatShortDay(dayKeyOf(appointment.startsAt))} · {formatTimeRange(appointment.startsAt, appointment.endsAt)}
        </p>
        <StatusChip status={appointment.status} awaitingOutcome={awaitingOutcome && appointment.status === 'CONFIRMED'} />
      </header>

      <h3 className="request-card__name">{appointment.patient.name}</h3>
      <ContactButtons phone={appointment.patient.phone} />
      <p className="request-card__service">{appointment.service.name}</p>

      {group === 'pendingApproval' && appointment.source === 'OFFSITE' && (
        <p className="request-card__meta">{originContent.offsite(appointment.createdBy?.name)}</p>
      )}
      {createdLabel && appointment.createdAt && (
        <p className="request-card__meta">
          {createdLabel} {formatDayMonthTime(appointment.createdAt)}
        </p>
      )}

      <AppointmentActions
        appointment={appointment}
        staffRole={staffRole}
        only={only}
        onDone={onDone}
        onConflict={onConflict}
      />
    </article>
  )
}
