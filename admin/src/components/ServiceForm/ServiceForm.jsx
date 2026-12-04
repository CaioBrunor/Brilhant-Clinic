import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { errorMessages } from '../../content/errors.js'
import { settingsContent } from '../../content/settings.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { updateService } from '../../services/settingsApi.js'
import { applyFieldErrors, describeRateLimit, hasOwnMessage, isForbidden } from '../../utils/apiErrors.js'
import { formatMoneyInput } from '../../utils/money.js'
import { buildServiceChanges, serviceSchema } from '../../utils/settingsSchemas.js'
import { Button } from '../Button/Button.jsx'
import { CheckboxField } from '../CheckboxField/CheckboxField.jsx'
import { MoneyField } from '../MoneyField/MoneyField.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { TextField } from '../TextField/TextField.jsx'
import './ServiceForm.css'

const content = settingsContent.form
const FIELD_ALIASES = { durationMinutes: 'duration', priceCents: 'price' }
const FIELDS = ['duration', 'price']

function describeFailure(error) {
  if (error.status === 429) {
    return describeRateLimit(error)
  }

  if (isForbidden(error)) {
    return settingsContent.services.forbidden
  }

  if (error.code === 'VALIDATION_ERROR') {
    return settingsContent.services.validation
  }

  if (hasOwnMessage(error)) {
    return error.message
  }

  return errorMessages.unexpected
}

/**
 * Formulário "Editar procedimento", dentro da folha (docs/design-painel-administrativo.md, 7.12): nome
 * e categoria só para leitura, Duração (minutos, de 15 em 15), Preço (vazio = "a confirmar com a
 * clínica") e "Ativo". O aviso "O preço aparece no site para os pacientes." fica SEMPRE à vista,
 * antes do botão de salvar: o preço cadastrado é público (decisão de 2026-11-19). Manda só o que
 * mudou. `onSaved(procedimento, mudanças)` quando a API aceitou (ou, sem mudança, com `{}` e sem
 * chamar a API); `onGone()` se o procedimento já não existe.
 */
export function ServiceForm({ service, categoryLabel, onSaved, onGone }) {
  const online = useOnlineStatus()
  const [formError, setFormError] = useState(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(serviceSchema),
    defaultValues: {
      duration: String(service.durationMinutes),
      price: service.priceCents === null ? '' : formatMoneyInput(service.priceCents),
      active: service.active,
    },
  })

  async function onSubmit(values) {
    setFormError(null)
    const changes = buildServiceChanges(values, service)

    if (Object.keys(changes).length === 0) {
      onSaved(service, changes)
      return
    }

    try {
      onSaved(await updateService(service.id, changes), changes)
    } catch (error) {
      if (error.status === 404) {
        onGone()
        return
      }

      const details = error.code === 'VALIDATION_ERROR' && Array.isArray(error.details) ? error.details : []
      const mapped = details.map(({ field, message }) => ({ field: FIELD_ALIASES[field] ?? field, message }))

      if (!applyFieldErrors(setError, mapped, FIELDS)) {
        setFormError(describeFailure(error))
      }
    }
  }

  return (
    <form className="service-form" noValidate onSubmit={handleSubmit(onSubmit)}>
      <dl className="service-form__readonly">
        <div>
          <dt>{content.name}</dt>
          <dd>{service.name}</dd>
        </div>
        <div>
          <dt>{content.category}</dt>
          <dd>{categoryLabel}</dd>
        </div>
      </dl>

      <TextField
        label={content.duration}
        hint={content.durationHint}
        inputMode="numeric"
        autoComplete="off"
        error={errors.duration?.message}
        {...register('duration')}
      />

      <MoneyField label={content.price} hint={content.priceHint} error={errors.price?.message} {...register('price')} />

      <CheckboxField label={content.active} hint={content.activeHint} {...register('active')} />

      <Notice tone="warning">{content.priceWarning}</Notice>

      {formError && <Notice tone="error">{formError}</Notice>}

      <Button type="submit" variant="primary" busy={isSubmitting} busyLabel={content.submitting} disabled={!online}>
        {content.submit}
      </Button>
    </form>
  )
}
