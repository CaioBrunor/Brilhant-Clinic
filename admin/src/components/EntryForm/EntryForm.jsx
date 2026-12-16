import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { errorMessages } from '../../content/errors.js'
import { financeContent } from '../../content/finance.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { createEntry, updateEntry } from '../../services/financeApi.js'
import { applyFieldErrors, describeConflict, describeRateLimit, hasOwnMessage, isForbidden } from '../../utils/apiErrors.js'
import { todayInClinic } from '../../utils/clinicDate.js'
import { buildEntryBody, buildEntryChanges, entrySchema } from '../../utils/financeSchemas.js'
import { formatMoneyInput } from '../../utils/money.js'
import { Button } from '../Button/Button.jsx'
import { CheckboxField } from '../CheckboxField/CheckboxField.jsx'
import { ChoiceField } from '../ChoiceField/ChoiceField.jsx'
import { MoneyField } from '../MoneyField/MoneyField.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { TextAreaField } from '../TextAreaField/TextAreaField.jsx'
import { TextField } from '../TextField/TextField.jsx'
import './EntryForm.css'

const content = financeContent.form
const KINDS = [
  { value: 'INCOME', label: content.kinds.INCOME },
  { value: 'EXPENSE', label: content.kinds.EXPENSE },
]
const FIELD_ALIASES = { amountCents: 'amount', occurredOn: 'date' }
const FIELDS = ['amount', 'date', 'category', 'description']

function describeFailure(error) {
  if (error.code === 'LINKED_TO_APPOINTMENT') {
    return financeContent.errors.linkedIncome
  }

  if (error.status === 429) {
    return describeRateLimit(error)
  }

  if (isForbidden(error)) {
    return financeContent.errors.forbidden
  }

  if (error.code === 'VALIDATION_ERROR') {
    return financeContent.errors.validation
  }

  if (hasOwnMessage(error)) {
    return error.message
  }

  return describeConflict(error) ?? errorMessages.unexpected
}

/**
 * Formulário de lançamento manual, dentro da folha (docs/design-painel-administrativo.md, 7.10):
 * Tipo (ganho ou gasto), Valor, Data, Categoria (com as já usadas como sugestão), Descrição
 * (opcional, 140) e, SÓ no gasto, a caixa "Gasto com divulgação" (base do custo por paciente
 * novo) e, ao criar, a dica de que o gasto de todo mês se cadastra em Gastos fixos. Com `entry`, edita (manda só o que mudou); sem, cria. Registro interno: não é cobrança.
 * `onSaved('created' | 'updated')` quando a API aceitou; `onGone()` se o lançamento já não existe.
 */
export function EntryForm({ entry, categories, onSaved, onGone }) {
  const online = useOnlineStatus()
  const listId = useId()
  const [formError, setFormError] = useState(null)
  const editing = Boolean(entry)
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(entrySchema),
    defaultValues: {
      kind: entry?.kind ?? 'EXPENSE',
      amount: entry ? formatMoneyInput(entry.amountCents) : '',
      date: entry?.occurredOn ?? todayInClinic(),
      category: entry?.category ?? '',
      description: entry?.description ?? '',
      marketing: entry?.marketing ?? false,
    },
  })
  const kind = useWatch({ control, name: 'kind' })

  async function onSubmit(values) {
    setFormError(null)

    try {
      if (editing) {
        const changes = buildEntryChanges(entry, values)

        if (Object.keys(changes).length === 0) {
          setFormError(content.noChanges)
          return
        }

        await updateEntry(entry.id, changes)
      } else {
        await createEntry(buildEntryBody(values))
      }

      onSaved(editing ? 'updated' : 'created')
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
    <form className="entry-form" noValidate onSubmit={handleSubmit(onSubmit)}>
      <ChoiceField
        legend={content.kind}
        name="kind"
        options={KINDS}
        value={kind}
        onChange={(value) => setValue('kind', value)}
      />
      {!editing && kind === 'EXPENSE' && <p className="entry-form__hint">{content.fixedHint}</p>}
      <MoneyField label={content.amount} error={errors.amount?.message} {...register('amount')} />
      <TextField
        label={content.date}
        type="date"
        autoComplete="off"
        error={errors.date?.message}
        {...register('date')}
      />
      <TextField
        label={content.category}
        hint={content.categoryHint}
        list={listId}
        autoComplete="off"
        error={errors.category?.message}
        {...register('category')}
      />
      <datalist id={listId}>
        {categories.map((category) => (
          <option key={category} value={category}>
            {category}
          </option>
        ))}
      </datalist>
      <TextAreaField
        label={content.description}
        hint={content.descriptionHint}
        maxLength={140}
        error={errors.description?.message}
        {...register('description')}
      />
      {kind === 'EXPENSE' && (
        <CheckboxField label={content.marketing} hint={content.marketingHint} {...register('marketing')} />
      )}

      {formError && <Notice tone="error">{formError}</Notice>}

      <Button type="submit" variant="primary" busy={isSubmitting} busyLabel={content.submitting} disabled={!online}>
        {editing ? content.submitEdit : content.submitNew}
      </Button>
    </form>
  )
}
