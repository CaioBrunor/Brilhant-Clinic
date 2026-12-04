import { useId } from 'react'
import { agendaContent } from '../../content/agenda.js'
import { useMediaQuery } from '../../hooks/useMediaQuery.js'
import { mergeEntries, needsAction } from '../../utils/agendaDay.js'
import { capitalizeFirst, formatDayHeading, formatTimeRange } from '../../utils/clinicDate.js'
import { formatPhone } from '../../utils/phone.js'
import { BlockStrip } from '../BlockStrip/BlockStrip.jsx'
import { OriginBadge } from '../OriginBadge/OriginBadge.jsx'
import { StatusChip } from '../StatusChip/StatusChip.jsx'
import './DayTable.css'

const COLUMNS = agendaContent.columns
// A coluna do procedimento só aparece a partir de xl (DayTable.css); abaixo disso a tabela tem 4 colunas.
const WIDE_QUERY = '(min-width: 80rem)'
const COLUMN_COUNT = { wide: 5, narrow: 4 }

function AppointmentTableRow({ appointment, onOpen }) {
  const attention = needsAction(appointment)
  const awaitingOutcome = appointment.status === 'CONFIRMED' && attention

  return (
    <tr className="day-table__row" data-attention={attention ? 'true' : undefined}>
      <td className="day-table__time">{formatTimeRange(appointment.startsAt, appointment.endsAt)}</td>
      <td>
        <button type="button" className="day-table__patient" onClick={() => onOpen(appointment)}>
          {appointment.patient.name}
        </button>
        {appointment.source === 'OFFSITE' && <OriginBadge />}
        {/* De lg a xl o procedimento passa para baixo do nome (a coluna dele só existe a partir de xl). */}
        <span className="day-table__service-under">{appointment.service.name}</span>
      </td>
      <td className="day-table__phone">{formatPhone(appointment.patient.phone)}</td>
      <td className="day-table__service-column">{appointment.service.name}</td>
      <td>
        <StatusChip status={appointment.status} awaitingOutcome={awaitingOutcome} />
      </td>
    </tr>
  )
}

/**
 * Um dia da agenda no desktop (docs/design-painel-administrativo.md, 6.8): `<section>` com o
 * cabeçalho do dia ("Hoje" quando for hoje, contagem de consultas) e uma tabela com Horário,
 * Paciente, Telefone, Procedimento e Estado. Bloqueios entram como linha que ocupa a largura toda,
 * na ordem do horário. O nome do paciente é um botão que abre o detalhe (a linha inteira também
 * clica, por um elemento esticado em CSS); o telefone é só texto. Dia sem nada: "Sem consultas".
 */
export function DayTable({ dayKey, entries, today, onOpen }) {
  const headingId = useId()
  // Sem matchMedia, vale a tabela cheia. O colSpan acompanha as colunas visíveis: um a mais abre uma coluna fantasma.
  const columnCount = useMediaQuery(WIDE_QUERY, true) ? COLUMN_COUNT.wide : COLUMN_COUNT.narrow
  const heading = capitalizeFirst(formatDayHeading(dayKey))
  const items = mergeEntries(entries)
  const count = entries.appointments.length

  return (
    <section className="day-table" aria-labelledby={headingId}>
      <header className="day-table__header">
        <h2 id={headingId}>{heading}</h2>
        {today && <span className="day-table__today">{agendaContent.today}</span>}
        <span className="day-table__count">
          {items.length === 0 ? agendaContent.noAppointmentsShort : count === 0 ? agendaContent.noAppointments : agendaContent.appointmentCount(count)}
        </span>
      </header>

      {items.length > 0 && (
        <table className="day-table__table" aria-label={agendaContent.tableLabel(heading.toLowerCase())}>
          <colgroup>
            <col className="day-table__col-time" />
            <col />
            <col className="day-table__col-phone" />
            <col className="day-table__service-column" />
            <col className="day-table__col-status" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">{COLUMNS.time}</th>
              <th scope="col">{COLUMNS.patient}</th>
              <th scope="col">{COLUMNS.phone}</th>
              <th scope="col" className="day-table__service-column">
                {COLUMNS.service}
              </th>
              <th scope="col">{COLUMNS.status}</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) =>
              item.type === 'block' ? (
                <tr key={item.key}>
                  <td colSpan={columnCount}>
                    <BlockStrip block={item.block} />
                  </td>
                </tr>
              ) : (
                <AppointmentTableRow key={item.key} appointment={item.appointment} onOpen={onOpen} />
              ),
            )}
          </tbody>
        </table>
      )}
    </section>
  )
}
