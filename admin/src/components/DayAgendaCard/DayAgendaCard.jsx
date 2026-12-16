import { useMemo } from 'react'
import { newAppointmentContent } from '../../content/newAppointment.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { fetchAppointments, fetchBlocks } from '../../services/appointmentsApi.js'
import { entriesByDay, mergeEntries } from '../../utils/agendaDay.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import { formatShortDay, formatTimeRange } from '../../utils/clinicDate.js'
import { BlockStrip } from '../BlockStrip/BlockStrip.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { Skeleton } from '../Skeleton/Skeleton.jsx'
import { StatusChip } from '../StatusChip/StatusChip.jsx'
import './DayAgendaCard.css'

const content = newAppointmentContent.dayCard

/**
 * "Agenda de <data>" (docs/design-painel-administrativo.md, 7.6): o dia escolhido na Nova
 * consulta, em lista compacta de SOMENTE LEITURA (sem folha de detalhe), para quem registra ver o
 * que já está marcado e bloqueado. Usa as mesmas rotas da Agenda. `reloadToken` muda para recarregar
 * (depois de um 409 de horário ocupado).
 */
export function DayAgendaCard({ dayKey, reloadToken }) {
  const day = useApiResource(
    (signal) =>
      Promise.all([
        fetchAppointments({ from: dayKey, to: dayKey }, signal),
        fetchBlocks({ from: dayKey, to: dayKey }, signal),
      ]).then(([appointments, blocks]) => ({ appointments, blocks })),
    `${dayKey}:${reloadToken}`,
  )
  const items = useMemo(
    () => (day.data ? mergeEntries(entriesByDay([dayKey], day.data.appointments, day.data.blocks).get(dayKey)) : []),
    [day.data, dayKey],
  )

  return (
    <section className="day-agenda-card" aria-labelledby={`day-agenda-${dayKey}`}>
      <h2 id={`day-agenda-${dayKey}`}>{content.title(formatShortDay(dayKey))}</h2>

      {day.status === 'loading' && (
        <div aria-busy="true">
          <Skeleton size="long" />
          <Skeleton />
        </div>
      )}

      {day.status === 'error' && <Notice tone="error">{describeLoadFailure(day.error, content.loadFailed)}</Notice>}

      {day.status === 'ready' && items.length === 0 && <p className="day-agenda-card__empty">{content.empty}</p>}

      {day.status === 'ready' && items.length > 0 && (
        <ul className="day-agenda-card__list" role="list">
          {items.map((item) =>
            item.type === 'block' ? (
              <BlockStrip key={item.key} as="li" block={item.block} />
            ) : (
              <li key={item.key} className="day-agenda-card__item">
                <span className="day-agenda-card__time">
                  {formatTimeRange(item.appointment.startsAt, item.appointment.endsAt)}
                </span>
                <span className="day-agenda-card__name">{item.appointment.patient.name}</span>
                <span className="day-agenda-card__service">{item.appointment.service.name}</span>
                <StatusChip status={item.appointment.status} />
              </li>
            ),
          )}
        </ul>
      )}
    </section>
  )
}
