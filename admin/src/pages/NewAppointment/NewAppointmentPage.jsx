import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { Button } from '../../components/Button/Button.jsx'
import { CheckboxField } from '../../components/CheckboxField/CheckboxField.jsx'
import { DayAgendaCard } from '../../components/DayAgendaCard/DayAgendaCard.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { SelectField } from '../../components/SelectField/SelectField.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { TextField } from '../../components/TextField/TextField.jsx'
import { TimeField } from '../../components/TimeField/TimeField.jsx'
import { errorMessages } from '../../content/errors.js'
import { newAppointmentContent } from '../../content/newAppointment.js'
import { routes } from '../../content/navigation.js'
import { useStaffAuth } from '../../contexts/useStaffAuth.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { createAppointment, fetchProfessionals, fetchServices } from '../../services/appointmentsApi.js'
import { offsiteWindow } from '../../utils/agendaWindow.js'
import { applyFieldErrors, describeRateLimit, hasOwnMessage, isForbidden } from '../../utils/apiErrors.js'
import { todayInClinic } from '../../utils/clinicDate.js'
import { isRealDay } from '../../utils/dayParam.js'
import { phoneMask, withMask } from '../../utils/inputMask.js'
import { buildAppointmentBody, createAppointmentSchema } from '../../utils/schedulingSchemas.js'
import './NewAppointmentPage.css'

const content = newAppointmentContent
const FIELDS = ['guestName', 'guestPhone', 'serviceId', 'date']
// O contrato chama o horário de `time`; no formulário ele são dois campos (hora e minutos).
const FIELD_ALIASES = { time: 'hour' }

function describeFailure(error) {
  if (error.code === 'SLOT_UNAVAILABLE') {
    return content.errors.slotUnavailable
  }

  if (error.code === 'PENDING_LIMIT') {
    return content.errors.pendingLimit
  }

  if (error.status === 429) {
    return describeRateLimit(error)
  }

  if (error.status === 404) {
    return content.errors.notFound
  }

  if (isForbidden(error)) {
    return content.errors.forbidden
  }

  if (hasOwnMessage(error)) {
    return error.message
  }

  return errorMessages.unexpected
}

// Procedimentos ativos, agrupados por categoria (na ordem em que a API os entrega).
function groupByCategory(services) {
  const groups = new Map()

  for (const service of services.filter(({ active }) => active)) {
    groups.set(service.category, [...(groups.get(service.category) ?? []), service])
  }

  return [...groups]
}

/**
 * Nova consulta (docs/design-painel-administrativo.md, 7.6): registra uma consulta feita por
 * fora, de paciente avulso (só nome e telefone; nenhum campo clínico, nenhum valor). A
 * proprietária registra já confirmada e pode marcar "fora do horário"; a recepção envia para a
 * aprovação da proprietária. O horário vai como data local + "HH:MM" e a API converte pelo fuso da
 * clínica. Ao lado (ou abaixo), a agenda do dia escolhido, só para consulta.
 */
export function NewAppointmentPage() {
  const { staff } = useStaffAuth()
  const online = useOnlineStatus()
  const navigate = useNavigate()
  const role = staff.role
  const today = todayInClinic()
  const window = offsiteWindow(today)
  const schema = useMemo(() => createAppointmentSchema(today), [today])
  const [formError, setFormError] = useState(null)
  const [dayReload, setDayReload] = useState(0)

  const catalog = useApiResource(
    (signal) =>
      Promise.all([fetchServices(signal), fetchProfessionals(signal)]).then(([services, professionals]) => ({
        services,
        professional: professionals[0] ?? null,
      })),
    'catalog',
  )

  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      guestName: '',
      guestPhone: '',
      serviceId: '',
      date: today,
      hour: '',
      minute: '',
      outsideHours: false,
    },
  })
  const date = useWatch({ control, name: 'date' })
  const dayToShow = isRealDay(date) && date >= window.min && date <= window.max ? date : null

  async function onSubmit(values) {
    setFormError(null)

    try {
      const created = await createAppointment(buildAppointmentBody(values, catalog.data.professional.id, role))
      navigate(`${routes.agenda}?dia=${values.date}&consulta=${created.id}`, {
        state: { notice: created.status === 'PENDING_APPROVAL' ? 'sent' : 'created' },
      })
    } catch (error) {
      const details = error.code === 'VALIDATION_ERROR' && Array.isArray(error.details) ? error.details : []

      if (details.some(({ field }) => field === 'date')) {
        setFormError(content.errors.window)
      } else if (
        !applyFieldErrors(
          setError,
          details.map(({ field, message }) => ({ field: FIELD_ALIASES[field] ?? field, message })),
          [...FIELDS, 'hour'],
        )
      ) {
        setFormError(error.code === 'VALIDATION_ERROR' ? content.errors.validation : describeFailure(error))
      }

      if (error.code === 'SLOT_UNAVAILABLE') {
        setDayReload((count) => count + 1)
      }
    }
  }

  const catalogReady = catalog.status === 'ready' && catalog.data.professional !== null

  return (
    <div className="new-appointment-page">
      <PageHeading>{content.pageTitle}</PageHeading>

      <div className="new-appointment-page__layout">
        <div className="new-appointment-page__form">
          {(catalog.status === 'error' || (catalog.status === 'ready' && !catalogReady)) && (
            <div className="new-appointment-page__catalog-error">
              <Notice tone="error">{content.catalogFailed}</Notice>
              <Button onClick={catalog.reload}>{content.retry}</Button>
            </div>
          )}

          <form noValidate onSubmit={handleSubmit(onSubmit)}>
            <TextField
              label={content.fields.name}
              hint={content.fields.nameHint}
              autoComplete="off"
              error={errors.guestName?.message}
              {...register('guestName')}
            />
            <TextField
              label={content.fields.phone}
              hint={content.fields.phoneHint}
              type="tel"
              inputMode="tel"
              autoComplete="off"
              error={errors.guestPhone?.message}
              {...withMask(phoneMask, register('guestPhone'))}
            />

            {catalog.status === 'loading' ? (
              <div className="new-appointment-page__loading">
                <output className="visually-hidden">{content.loadingCatalog}</output>
                <Skeleton size="short" />
                <Skeleton />
              </div>
            ) : (
              catalogReady && (
                <>
                  <SelectField
                    label={content.fields.service}
                    error={errors.serviceId?.message}
                    {...register('serviceId')}
                  >
                    <option value="">{content.fields.servicePlaceholder}</option>
                    {groupByCategory(catalog.data.services).map(([category, items]) => (
                      <optgroup key={category} label={content.categories[category] ?? category}>
                        {items.map((service) => (
                          <option key={service.id} value={service.id}>
                            {service.name}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </SelectField>
                  <TextField
                    label={content.fields.professional}
                    hint={content.fields.professionalHint}
                    value={catalog.data.professional.name}
                    readOnly
                  />
                </>
              )
            )}

            <TextField
              label={content.fields.date}
              type="date"
              min={window.min}
              max={window.max}
              autoComplete="off"
              error={errors.date?.message}
              {...register('date')}
            />
            <TimeField
              legend={content.fields.time}
              hourProps={register('hour')}
              minuteProps={register('minute')}
              error={errors.hour?.message ?? errors.minute?.message}
            />

            {role === 'OWNER' && <CheckboxField label={content.fields.outsideHours} {...register('outsideHours')} />}
            {role === 'RECEPTION' && <Notice tone="info">{content.receptionNotice}</Notice>}

            <p className="new-appointment-page__purpose">{content.purpose}</p>
            {formError && <Notice tone="error">{formError}</Notice>}

            <Button
              type="submit"
              variant="primary"
              busy={isSubmitting}
              busyLabel={content.submitting[role]}
              disabled={!online || !catalogReady}
            >
              {content.submit[role]}
            </Button>
          </form>
        </div>

        {dayToShow && <DayAgendaCard dayKey={dayToShow} reloadToken={dayReload} />}
      </div>
    </div>
  )
}
