import { useEffect, useRef } from 'react'
import { detailContent, originContent } from '../../content/agenda.js'
import { capitalizeFirst, dayKeyOf, formatDayHeading, formatDayMonthTime, formatTime } from '../../utils/clinicDate.js'
import { needsAction } from '../../utils/agendaDay.js'
import { AppointmentActions } from '../AppointmentActions/AppointmentActions.jsx'
import { AppointmentAnamnesis } from '../AppointmentAnamnesis/AppointmentAnamnesis.jsx'
import { Button } from '../Button/Button.jsx'
import { ContactButtons } from '../ContactButtons/ContactButtons.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { OriginBadge } from '../OriginBadge/OriginBadge.jsx'
import { Sheet } from '../Sheet/Sheet.jsx'
import { Skeleton } from '../Skeleton/Skeleton.jsx'
import { StockAlertsNotice } from '../StockAlertsNotice/StockAlertsNotice.jsx'
import { StatusChip } from '../StatusChip/StatusChip.jsx'
import './AppointmentSheet.css'

function Details({ appointment, staffRole }) {
  const awaitingOutcome = appointment.status === 'CONFIRMED' && needsAction(appointment)
  const offsite = appointment.source === 'OFFSITE'
  const outcomeMarked = appointment.status === 'COMPLETED' || appointment.status === 'NO_SHOW'

  return (
    <div className="appointment-sheet__details">
      <div className="appointment-sheet__badges">
        <StatusChip status={appointment.status} awaitingOutcome={awaitingOutcome} />
        {offsite && <OriginBadge />}
      </div>

      <p className="appointment-sheet__when">
        {detailContent.at(
          capitalizeFirst(formatDayHeading(dayKeyOf(appointment.startsAt))),
          `${formatTime(appointment.startsAt)} às ${formatTime(appointment.endsAt)}`,
        )}
      </p>

      <ContactButtons phone={appointment.patient.phone} />

      <dl className="appointment-sheet__list">
        <div>
          <dt>{detailContent.fields.service}</dt>
          <dd>{appointment.service.name}</dd>
        </div>
        {(appointment.faceRegions.length > 0 || appointment.faceRegionsDeferred) && (
          <div>
            <dt>{detailContent.fields.regions}</dt>
            <dd>
              {appointment.faceRegions.length > 0 ? (
                <ul className="appointment-sheet__regions" role="list">
                  {appointment.faceRegions.map((region) => (
                    <li key={region.key}>{region.label}</li>
                  ))}
                </ul>
              ) : (
                detailContent.regionsDeferred
              )}
            </dd>
          </div>
        )}
        <div>
          <dt>{detailContent.fields.professional}</dt>
          <dd>{appointment.professional.name}</dd>
        </div>
        <div>
          <dt>{detailContent.fields.origin}</dt>
          <dd>{offsite ? originContent.offsite(appointment.createdBy?.name) : originContent.site}</dd>
        </div>
        {appointment.createdAt && (
          <div>
            <dt>{detailContent.fields.receivedAt}</dt>
            <dd>{formatDayMonthTime(appointment.createdAt)}</dd>
          </div>
        )}
      </dl>

      {staffRole === 'RECEPTION' && outcomeMarked && <p className="appointment-sheet__hint">{detailContent.wrongOutcome}</p>}
    </div>
  )
}

/**
 * Detalhe da consulta, em folha (docs/design-painel-administrativo.md, 7.4). Mostra estado, data
 * e hora, contato, dados da consulta e as ações permitidas (`allowedActions`). Sem valor em
 * dinheiro, para nenhum perfil.
 *
 * - `status`: 'ready', 'loading' (esqueleto) ou 'error' ("Tentar novamente").
 * - `notice`: aviso no topo, anunciado e com o foco (por exemplo, o 409 "Esta consulta foi
 *   atualizada por outra pessoa."). Com `notice.stockAlerts` (os produtos que acabaram com a consulta), o aviso de
 *   estoque entra logo abaixo, sem sumir sozinho, e é ele que recebe o foco.
 * - `onDone(consultaAtualizada, ação)`, `onConflict()`: vêm das ações; `onClose` fecha a folha.
 */
export function AppointmentSheet({ status, appointment, staffRole, notice, onClose, onDone, onConflict, onRetry }) {
  const noticeRef = useRef(null)

  const hasStockAlerts = notice?.stockAlerts?.length > 0

  useEffect(() => {
    // Com aviso de estoque, é ele que recebe o foco (o `StockAlertsNotice` o leva ao montar).
    if (notice && !hasStockAlerts) {
      noticeRef.current?.focus()
    }
  }, [notice, hasStockAlerts])

  return (
    <Sheet title={appointment?.patient.name ?? detailContent.title} onClose={onClose}>
      {notice && (
        <div className="appointment-sheet__notice">
          <Notice ref={noticeRef} tone={notice.tone} tabIndex={-1}>
            {notice.text}
          </Notice>
          {hasStockAlerts && <StockAlertsNotice alerts={notice.stockAlerts} focus />}
        </div>
      )}

      {status === 'loading' && (
        <output className="appointment-sheet__loading">
          <span className="visually-hidden">{detailContent.loading}</span>
          <Skeleton size="short" />
          <Skeleton size="long" />
          <Skeleton />
          <Skeleton size="long" />
        </output>
      )}

      {status === 'error' && (
        <div className="appointment-sheet__error">
          <Notice tone="error">{detailContent.loadFailed}</Notice>
          <Button onClick={onRetry}>
            {detailContent.retry}
          </Button>
        </div>
      )}

      {status === 'ready' && appointment && (
        <>
          <Details appointment={appointment} staffRole={staffRole} />
          <AppointmentAnamnesis appointment={appointment} />
          <AppointmentActions appointment={appointment} staffRole={staffRole} onDone={onDone} onConflict={onConflict} />
        </>
      )}
    </Sheet>
  )
}
