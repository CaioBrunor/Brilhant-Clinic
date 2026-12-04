import { useState } from 'react'
import { errorMessages } from '../../content/errors.js'
import { settingsContent } from '../../content/settings.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { saveWorkingHours } from '../../services/settingsApi.js'
import { describeRateLimit, hasOwnMessage, isForbidden } from '../../utils/apiErrors.js'
import { formatDateTime } from '../../utils/clinicDate.js'
import { addPeriod, countPeriods, daysFromApi, MAX_PERIODS, periodsForApi, removePeriod, updatePeriod, validateDays } from '../../utils/workingHours.js'
import { Button } from '../Button/Button.jsx'
import { DayHoursCard } from '../DayHoursCard/DayHoursCard.jsx'
import { Notice } from '../Notice/Notice.jsx'
import './WorkingHoursEditor.css'

const content = settingsContent.hours

function describeFailure(error) {
  if (error.status === 429) {
    return describeRateLimit(error)
  }

  if (isForbidden(error)) {
    return content.forbidden
  }

  if (error.status === 404) {
    return content.notFound
  }

  if (error.code === 'VALIDATION_ERROR') {
    return content.serverInvalid
  }

  if (hasOwnMessage(error)) {
    return error.message
  }

  return errorMessages.unexpected
}

/**
 * Editor semanal do horário de atendimento (docs/design-painel-administrativo.md, 7.12): um cartão por
 * dia, de segunda a domingo, e "Salvar horário", que troca a semana inteira. Os erros por dia só
 * aparecem depois da primeira tentativa de salvar e somem conforme a pessoa corrige. Depois de salvar,
 * as consultas já marcadas que caem fora do horário novo são listadas (nome, data e hora): elas NÃO
 * mudam nem são canceladas. `periods` é o horário que a API mandou; o editor guarda a cópia que a
 * pessoa edita (quem o usa dá uma `key` nova para recomeçar de outro horário).
 */
export function WorkingHoursEditor({ professionalId, periods }) {
  const online = useOnlineStatus()
  const [days, setDays] = useState(() => daysFromApi(periods))
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState(null)
  const [failure, setFailure] = useState(null)
  const errors = submitted ? validateDays(days) : {}

  const edit = (change) => {
    setResult(null)
    setDays(change)
  }

  async function save() {
    setSubmitted(true)
    setFailure(null)
    setResult(null)

    if (Object.keys(validateDays(days)).length > 0) {
      setFailure(content.fixErrors)
      return
    }

    if (countPeriods(days) > MAX_PERIODS) {
      setFailure(content.tooManyPeriods)
      return
    }

    setSaving(true)

    try {
      const saved = await saveWorkingHours(professionalId, periodsForApi(days))

      setDays(daysFromApi(saved.periods))
      setSubmitted(false)
      setResult(saved)
    } catch (error) {
      setFailure(describeFailure(error))
    } finally {
      setSaving(false)
    }
  }

  const outside = result?.appointmentsOutsideHours ?? []

  return (
    <div className="working-hours-editor">
      <ul className="working-hours-editor__days" role="list">
        {days.map((day) => (
          <DayHoursCard
            key={day.weekday}
            day={day}
            error={errors[day.weekday]}
            disabled={saving}
            onAdd={() => edit((current) => addPeriod(current, day.weekday))}
            onRemove={(id) => edit((current) => removePeriod(current, day.weekday, id))}
            onChange={(id, changes) => edit((current) => updatePeriod(current, day.weekday, id, changes))}
          />
        ))}
      </ul>

      {failure && <Notice tone="error">{failure}</Notice>}

      {result && <Notice tone="success">{content.saved}</Notice>}

      {outside.length > 0 && (
        <Notice tone="warning">
          <p>{content.outside(outside.length)}</p>
          <ul className="working-hours-editor__outside" role="list">
            {outside.map((appointment) => (
              <li key={appointment.id}>{content.outsideItem(appointment.patient.name, formatDateTime(appointment.startsAt))}</li>
            ))}
          </ul>
        </Notice>
      )}

      <Button variant="primary" busy={saving} busyLabel={content.saving} disabled={!online} onClick={save}>
        {content.save}
      </Button>
    </div>
  )
}
