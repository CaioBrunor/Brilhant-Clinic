import { zodResolver } from '@hookform/resolvers/zod'
import { TriangleAlert } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { stockContent } from '../../content/stock.js'
import { useDebouncedValue } from '../../hooks/useDebouncedValue.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { correctItem } from '../../services/stockApi.js'
import { applyFieldErrors, describeConflict } from '../../utils/apiErrors.js'
import { quantityMask, withMask } from '../../utils/inputMask.js'
import { describeStockFailure, formatQuantity } from '../../utils/stock.js'
import { correctSchema } from '../../utils/stockSchemas.js'
import { Button } from '../Button/Button.jsx'
import { ChoiceField } from '../ChoiceField/ChoiceField.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { TextField } from '../TextField/TextField.jsx'
import './StockCorrectForm.css'

const content = stockContent.correctForm
const REASONS = Object.entries(content.reasons).map(([value, label]) => ({ value, label }))

// "Vai de 49 para 47 (2 a menos)."; igual à atual ou campo vazio: sem prévia.
function previewText(from, typed) {
  if (!/^\d+$/.test(typed) || Number(typed) === from) {
    return ''
  }

  const to = Number(typed)

  return content.preview(from, to, to > from ? content.more(to - from) : content.less(from - to))
}

/**
 * Folha "Corrigir quantidade" (docs/design-painel-administrativo.md, 7.9.2): a quantidade certa agora (0 vale),
 * o motivo (lista fixa, sem texto livre) e a prévia "Vai de 49 para 47 (2 a menos)." A tela manda
 * `expectedQuantity` = a quantidade que a pessoa VIU: se mudou desde então, a API responde 409 e `onChanged()`
 * fecha a folha e recarrega a lista. Com `inform` (produto que veio do estoque antigo, sem quantidade): título e
 * contexto próprios, sem motivo (manda `COUNT`) e sem prévia, e 0 vale. `onDone(produto)`; `onInactive()` (409);
 * `onGone()` (404).
 */
export function StockCorrectForm({ item, inform = false, onDone, onChanged, onInactive, onGone }) {
  const online = useOnlineStatus()
  const [formError, setFormError] = useState(null)
  const schema = useMemo(() => correctSchema({ current: item.quantity, inform }), [item.quantity, inform])
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { quantity: inform ? '' : String(item.quantity), reason: '' },
  })
  const reason = useWatch({ control, name: 'reason' })
  const typed = useDebouncedValue(useWatch({ control, name: 'quantity' }) ?? '')
  const preview = inform ? '' : previewText(item.quantity, typed)

  async function onSubmit(values) {
    setFormError(null)

    try {
      onDone(
        await correctItem(item.id, {
          quantity: Number(values.quantity),
          expectedQuantity: item.quantity,
          reason: inform ? 'COUNT' : values.reason,
        }),
      )
    } catch (error) {
      if (error.code === 'STOCK_QUANTITY_CHANGED') {
        onChanged()
      } else if (error.code === 'STOCK_ITEM_INACTIVE') {
        onInactive()
      } else if (error.status === 404) {
        onGone()
      } else {
        const details = error.code === 'VALIDATION_ERROR' && Array.isArray(error.details) ? error.details : []

        if (!applyFieldErrors(setError, details, ['quantity', 'reason'])) {
          setFormError(error.code === 'VALIDATION_ERROR' ? stockContent.form.validation : (describeConflict(error) ?? describeStockFailure(error)))
        }
      }
    }
  }

  return (
    <form className="stock-correct-form" noValidate onSubmit={handleSubmit(onSubmit)}>
      <p className="stock-correct-form__context">
        {inform ? content.informContext : content.now(formatQuantity(item.quantity, item.unit))}
      </p>
      <TextField
        label={inform ? content.informQuantity : content.quantity}
        inputMode="numeric"
        autoComplete="off"
        error={errors.quantity?.message}
        {...withMask(quantityMask, register('quantity'))}
      />
      <output className="stock-correct-form__preview">{preview}</output>

      {!inform && (
        <div className="stock-correct-form__reason">
          <ChoiceField
            legend={content.reason}
            name="stock-correct-reason"
            options={REASONS}
            value={reason}
            onChange={(value) => setValue('reason', value, { shouldValidate: Boolean(errors.reason) })}
          />
          {errors.reason && (
            <p className="stock-correct-form__error" id="stock-correct-reason-error">
              <TriangleAlert className="stock-correct-form__error-icon" aria-hidden="true" strokeWidth={1.75} />
              <span>{errors.reason.message}</span>
            </p>
          )}
        </div>
      )}

      {formError && <Notice tone="error">{formError}</Notice>}

      <Button
        type="submit"
        variant="primary"
        busy={isSubmitting}
        busyLabel={inform ? content.informSubmitting : content.submitting}
        disabled={!online}
      >
        {inform ? content.informSubmit : content.submit}
      </Button>
    </form>
  )
}
