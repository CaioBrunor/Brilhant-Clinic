import { ClipboardList, Lock, NotebookPen, Printer } from 'lucide-react'
import { useContext } from 'react'
import { anamnesisContent } from '../../content/anamnesis.js'
import { anamnesisPaths } from '../../content/navigation.js'
import { StaffAuthContext } from '../../contexts/staffAuthContext.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { fetchAppointmentRecords } from '../../services/anamnesisApi.js'
import { formatDate } from '../../utils/anamnesisDates.js'
import { describeAnamnesisFailure } from '../../utils/anamnesisErrors.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import { hasPermission } from '../../utils/permissions.js'
import { Button } from '../Button/Button.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { Skeleton } from '../Skeleton/Skeleton.jsx'
import './AppointmentAnamnesis.css'

const content = anamnesisContent.sheet
// O bloco aparece para quem o paciente já está presente (ou esteve): confirmada, realizada ou com falta.
const STATUSES = ['CONFIRMED', 'COMPLETED', 'NO_SHOW']
// Mas a ficha só se CRIA em consulta confirmada ou realizada: com falta o paciente não veio (o servidor recusa com
// 409 ANAMNESIS_NOT_ALLOWED). Lista e "Abrir" continuam nos três estados.
const FILL_STATUSES = ['CONFIRMED', 'COMPLETED']

function RecordRow({ id, text, label, printLabel }) {
  return (
    <li className="appointment-anamnesis__row">
      <span className="appointment-anamnesis__text">{text}</span>
      <span className="appointment-anamnesis__buttons">
        <Button variant="ghost" to={anamnesisPaths.record(id)} aria-label={label}>
          {content.open}
        </Button>
        <Button variant="ghost" icon={Printer} to={anamnesisPaths.printRecord(id)} aria-label={printLabel}>
          {content.print}
        </Button>
      </span>
    </li>
  )
}

function Records({ appointment, canFill }) {
  const records = useApiResource((signal) => fetchAppointmentRecords(appointment.id, signal), `anamnesis:${appointment.id}`)

  if (records.status === 'loading') {
    return (
      <div className="appointment-anamnesis__state" aria-busy="true">
        <output className="visually-hidden">{content.loading}</output>
        <Skeleton size="long" />
        <Skeleton size="short" />
      </div>
    )
  }

  if (records.status === 'error') {
    return (
      <div className="appointment-anamnesis__state">
        <Notice tone="error">{describeAnamnesisFailure(records.error, describeLoadFailure(records.error, content.loadFailed))}</Notice>
        <Button onClick={records.reload}>{anamnesisContent.retry}</Button>
      </div>
    )
  }

  const { records: own, previous } = records.data

  return (
    <>
      {own.length === 0 ? (
        <p className="appointment-anamnesis__none">{content.none}</p>
      ) : (
        <ul className="appointment-anamnesis__list" role="list">
          {own.map((record) => (
            <RecordRow
              key={record.id}
              id={record.id}
              text={content.line(record.templateTitle, formatDate(record.createdAt))}
              label={content.openLabel(record.templateTitle)}
              printLabel={content.printLabel(record.templateTitle)}
            />
          ))}
        </ul>
      )}

      {canFill && (
        <Button icon={NotebookPen} to={anamnesisPaths.newRecord(appointment.id)}>
          {own.length === 0 ? content.fill : content.fillAnother}
        </Button>
      )}

      {previous.length > 0 && (
        <div className="appointment-anamnesis__previous">
          <h4>{content.previousTitle}</h4>
          <ul className="appointment-anamnesis__list" role="list">
            {previous.map((record) => (
              <RecordRow
                key={record.id}
                id={record.id}
                text={content.previousLine(record.patientName, record.templateTitle, record.serviceName, formatDate(record.createdAt))}
                label={content.openLabel(record.templateTitle)}
                printLabel={content.printLabel(record.templateTitle)}
              />
            ))}
          </ul>
        </div>
      )}
    </>
  )
}

/**
 * O bloco Anamnese da folha da consulta (docs/design-painel-administrativo.md, 19.6): só para consulta
 * confirmada, realizada ou com falta, e só para quem tem `anamnesis.view`. "Preencher" só em confirmada ou realizada. Lista as fichas desta consulta e as
 * anteriores do mesmo paciente (só título, procedimento e data, com o nome do paciente em cada linha) e leva a
 * "Preencher anamnese" (`anamnesis.fill`), à ficha e à impressão. Não traz resposta nenhuma: a ficha só se abre
 * (e só então é lida e auditada) na própria página.
 */
export function AppointmentAnamnesis({ appointment }) {
  const permissions = useContext(StaffAuthContext)?.permissions ?? []

  if (!STATUSES.includes(appointment.status) || !hasPermission(permissions, 'anamnesis.view')) {
    return null
  }

  return (
    <section className="appointment-anamnesis" aria-labelledby={`anamnesis-${appointment.id}`}>
      <h3 id={`anamnesis-${appointment.id}`} className="appointment-anamnesis__title">
        <ClipboardList className="appointment-anamnesis__icon" aria-hidden="true" strokeWidth={1.75} />
        {content.title}
      </h3>
      <p className="appointment-anamnesis__privacy">
        <Lock className="appointment-anamnesis__privacy-icon" aria-hidden="true" strokeWidth={1.75} />
        {anamnesisContent.privacy}
      </p>
      <Records
        appointment={appointment}
        canFill={hasPermission(permissions, 'anamnesis.fill') && FILL_STATUSES.includes(appointment.status)}
      />
    </section>
  )
}
