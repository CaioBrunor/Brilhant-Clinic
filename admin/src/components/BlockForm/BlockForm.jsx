import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { blocksContent } from '../../content/newAppointment.js'
import { errorMessages } from '../../content/errors.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { createBlock } from '../../services/appointmentsApi.js'
import { applyFieldErrors, describeRateLimit, hasOwnMessage, isForbidden } from '../../utils/apiErrors.js'
import { todayInClinic } from '../../utils/clinicDate.js'
import { buildBlockBody, createBlockSchema } from '../../utils/schedulingSchemas.js'
import { Button } from '../Button/Button.jsx'
import { ChoiceField } from '../ChoiceField/ChoiceField.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { TextAreaField } from '../TextAreaField/TextAreaField.jsx'
import { TextField } from '../TextField/TextField.jsx'
import { TimeField } from '../TimeField/TimeField.jsx'
import './BlockForm.css'

const content = blocksContent.form
const KINDS = [
  { value: 'day', label: content.kinds.day },
  { value: 'period', label: content.kinds.period },
]
const FIELDS = ['fromDate', 'toDate', 'startHour', 'endHour', 'reason']
// O contrato chama os horários de `startTime` e `endTime`; no formulário são hora e minutos.
const FIELD_ALIASES = { startTime: 'startHour', endTime: 'endHour' }

function describeFailure(error) {
  if (error.status === 429) {
    return describeRateLimit(error)
  }

  if (isForbidden(error)) {
    return blocksContent.errors.forbidden
  }

  if (error.status === 404) {
    return blocksContent.errors.notFound
  }

  if (error.code === 'VALIDATION_ERROR') {
    return blocksContent.errors.validation
  }

  if (hasOwnMessage(error)) {
    return error.message
  }

  return errorMessages.unexpected
}

/**
 * Formulário de novo bloqueio (docs/design-painel-administrativo.md, 7.7), dentro da folha: "Dia
 * inteiro" (de/até, até 31 dias) ou "Período" (um dia, das/às) e um motivo opcional, de uso
 * interno. Bloquear NÃO cancela consultas: a API devolve as que o bloqueio atinge e `onCreated`
 * entrega isso a quem chamou, para avisar os pacientes.
 */
export function BlockForm({ professional, onCreated }) {
  const online = useOnlineStatus()
  const today = todayInClinic()
  const schema = useMemo(() => createBlockSchema(today), [today])
  const [formError, setFormError] = useState(null)
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      kind: 'day',
      fromDate: today,
      toDate: today,
      startHour: '',
      startMinute: '',
      endHour: '',
      endMinute: '',
      reason: '',
    },
  })
  const kind = useWatch({ control, name: 'kind' })

  async function onSubmit(values) {
    setFormError(null)

    try {
      onCreated(await createBlock(buildBlockBody(values, professional.id)))
    } catch (error) {
      const details = error.code === 'VALIDATION_ERROR' && Array.isArray(error.details) ? error.details : []
      const mapped = details.map(({ field, message }) => ({ field: FIELD_ALIASES[field] ?? field, message }))

      if (!applyFieldErrors(setError, mapped, FIELDS)) {
        setFormError(describeFailure(error))
      }
    }
  }

  return (
    <form className="block-form" noValidate onSubmit={handleSubmit(onSubmit)}>
      <ChoiceField
        legend={content.kind}
        name="kind"
        options={KINDS}
        value={kind}
        onChange={(value) => setValue('kind', value)}
      />

      {kind === 'day' ? (
        <div className="block-form__dates">
          <TextField
            label={content.from}
            type="date"
            min={today}
            autoComplete="off"
            error={errors.fromDate?.message}
            {...register('fromDate')}
          />
          <TextField
            label={content.to}
            type="date"
            min={today}
            autoComplete="off"
            error={errors.toDate?.message}
            {...register('toDate')}
          />
        </div>
      ) : (
        <>
          <TextField
            label={content.date}
            type="date"
            min={today}
            autoComplete="off"
            error={errors.fromDate?.message}
            {...register('fromDate')}
          />
          <TimeField
            legend={content.start}
            hourProps={register('startHour')}
            minuteProps={register('startMinute')}
            error={errors.startHour?.message ?? errors.startMinute?.message}
          />
          <TimeField
            legend={content.end}
            hourProps={register('endHour')}
            minuteProps={register('endMinute')}
            error={errors.endHour?.message ?? errors.endMinute?.message}
          />
        </>
      )}

      <TextAreaField
        label={content.reason}
        hint={content.reasonHint}
        maxLength={200}
        error={errors.reason?.message}
        {...register('reason')}
      />

      {formError && <Notice tone="error">{formError}</Notice>}

      <Button type="submit" variant="primary" busy={isSubmitting} busyLabel={content.submitting} disabled={!online}>
        {content.submit}
      </Button>
    </form>
  )
}
