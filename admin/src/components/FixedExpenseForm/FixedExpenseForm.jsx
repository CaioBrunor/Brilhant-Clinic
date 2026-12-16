import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { errorMessages } from '../../content/errors.js'
import { financeContent } from '../../content/finance.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { createFixedExpense, deleteFixedExpense, updateFixedExpense } from '../../services/financeApi.js'
import { applyFieldErrors, describeConflict, describeRateLimit, hasOwnMessage, isForbidden } from '../../utils/apiErrors.js'
import { formatMonthTitle } from '../../utils/clinicDate.js'
import {
  buildFixedExpenseBody,
  buildFixedExpenseChanges,
  fixedExpenseSchema,
  monthToInput,
} from '../../utils/financeSchemas.js'
import { dayOfMonthMask, monthMask, withMask } from '../../utils/inputMask.js'
import { formatMoneyInput, parseMoney } from '../../utils/money.js'
import { Button } from '../Button/Button.jsx'
import { CheckboxField } from '../CheckboxField/CheckboxField.jsx'
import { ConfirmDialog } from '../ConfirmDialog/ConfirmDialog.jsx'
import { MoneyField } from '../MoneyField/MoneyField.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { TextAreaField } from '../TextAreaField/TextAreaField.jsx'
import { TextField } from '../TextField/TextField.jsx'
import './FixedExpenseForm.css'

const content = financeContent.fixedForm
const FIELD_ALIASES = { amountCents: 'amount', dayOfMonth: 'day', startMonth: 'start', endMonth: 'end' }
const FIELDS = ['category', 'description', 'amount', 'day', 'start', 'end']

function describeFailure(error) {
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
 * Formulário de gasto fixo, dentro da folha (docs/design-painel-administrativo.md, 19.3): Categoria,
 * Descrição (opcional), Valor por mês, Dia do mês, Mês de início, Mês de fim (opcional) e "Gasto com
 * divulgação". O dia e os meses se formatam sozinhos enquanto a pessoa digita só números. Com `fixed`,
 * edita (manda só o que mudou; o mês de início é só leitura; o valor novo vale do mês atual em diante, e o
 * aviso diz isso) e oferece "Apagar este gasto fixo", para cadastro feito por engano. Sem, cria.
 * `onSaved('created' | 'updated', gastoFixo)` quando a API aceitou; `onDeleted(quantidade)` depois de
 * apagar; `onGone()` se o gasto fixo já não existe.
 */
export function FixedExpenseForm({ fixed, categories, currentMonth, onSaved, onDeleted, onGone }) {
  const online = useOnlineStatus()
  const listId = useId()
  const [formError, setFormError] = useState(null)
  const [deleting, setDeleting] = useState({ open: false, busy: false, error: null })
  const editing = Boolean(fixed)
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(fixedExpenseSchema),
    defaultValues: {
      category: fixed?.category ?? '',
      description: fixed?.description ?? '',
      amount: fixed ? formatMoneyInput(fixed.amountCents) : '',
      day: fixed ? String(fixed.dayOfMonth) : '',
      start: monthToInput(fixed?.startMonth ?? currentMonth),
      end: fixed?.endMonth ? monthToInput(fixed.endMonth) : '',
      marketing: fixed?.marketing ?? false,
    },
  })
  const amount = useWatch({ control, name: 'amount' })
  const valueChanged = editing && parseMoney(amount) !== null && parseMoney(amount) !== fixed.amountCents

  async function onSubmit(values) {
    setFormError(null)

    try {
      if (editing) {
        const changes = buildFixedExpenseChanges(fixed, values)

        if (Object.keys(changes).length === 0) {
          setFormError(content.noChanges)
          return
        }

        onSaved('updated', await updateFixedExpense(fixed.id, changes))
      } else {
        onSaved('created', await createFixedExpense(buildFixedExpenseBody(values)))
      }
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

  async function confirmDelete() {
    setDeleting({ open: true, busy: true, error: null })

    try {
      onDeleted((await deleteFixedExpense(fixed.id)).removedEntries)
    } catch (error) {
      if (error.status === 404) {
        onGone()
        return
      }

      setDeleting({ open: true, busy: false, error: describeFailure(error) })
    }
  }

  return (
    <form className="fixed-expense-form" noValidate onSubmit={handleSubmit(onSubmit)}>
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
      <MoneyField label={content.amount} error={errors.amount?.message} {...register('amount')} />
      <TextField
        label={content.day}
        hint={content.dayHint}
        inputMode="numeric"
        autoComplete="off"
        error={errors.day?.message}
        {...withMask(dayOfMonthMask, register('day'))}
      />
      <TextField
        label={content.start}
        hint={editing ? content.startReadOnlyHint : content.startHint}
        inputMode="numeric"
        autoComplete="off"
        placeholder={content.monthPlaceholder}
        readOnly={editing}
        error={errors.start?.message}
        {...withMask(monthMask, register('start'))}
      />
      <TextField
        label={content.end}
        hint={content.endHint}
        inputMode="numeric"
        autoComplete="off"
        placeholder={content.monthPlaceholder}
        error={errors.end?.message}
        {...withMask(monthMask, register('end'))}
      />
      <CheckboxField label={content.marketing} hint={content.marketingHint} {...register('marketing')} />

      {valueChanged && <Notice tone="info">{content.newValue(formatMonthTitle(currentMonth))}</Notice>}
      {formError && <Notice tone="error">{formError}</Notice>}

      <Button type="submit" variant="primary" busy={isSubmitting} busyLabel={content.submitting} disabled={!online}>
        {editing ? content.submitEdit : content.submitNew}
      </Button>

      {editing && (
        <Button
          variant="ghost"
          className="fixed-expense-form__delete"
          disabled={!online || isSubmitting}
          onClick={() => setDeleting({ open: true, busy: false, error: null })}
        >
          {content.deleteLink}
        </Button>
      )}

      {deleting.open && (
        <ConfirmDialog
          title={financeContent.deleteFixedDialog.title(fixed.category)}
          text={financeContent.deleteFixedDialog.text(fixed.generatedMonths)}
          confirmLabel={financeContent.deleteFixedDialog.confirm}
          busyLabel={financeContent.deleteFixedDialog.busy}
          hard
          busy={deleting.busy}
          error={deleting.error}
          offline={!online}
          onConfirm={confirmDelete}
          onClose={() => setDeleting({ open: false, busy: false, error: null })}
        />
      )}
    </form>
  )
}
