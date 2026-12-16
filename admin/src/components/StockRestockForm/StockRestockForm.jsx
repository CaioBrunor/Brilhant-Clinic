import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { stockContent } from '../../content/stock.js'
import { useDebouncedValue } from '../../hooks/useDebouncedValue.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { restockItem } from '../../services/stockApi.js'
import { applyFieldErrors } from '../../utils/apiErrors.js'
import { quantityMask, withMask } from '../../utils/inputMask.js'
import { formatMoneyInput, parseMoney } from '../../utils/money.js'
import { describeStockFailure, formatQuantity } from '../../utils/stock.js'
import { restockSchema } from '../../utils/stockSchemas.js'
import { Button } from '../Button/Button.jsx'
import { MoneyField } from '../MoneyField/MoneyField.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { TextField } from '../TextField/TextField.jsx'
import './StockRestockForm.css'

const content = stockContent.restockForm
const MAX_QUANTITY = 99_999

/**
 * Folha "Repor" (docs/design-painel-administrativo.md, 7.9.2): a quantidade que chegou (somada à atual), com a
 * prévia "Vão ficar 99 frascos." (só quando o número fecha, pausa de 400 ms) e, para quem vê dinheiro
 * (`withMoney`), o novo valor de cada unidade (já com o atual; só vai se mudou). `onDone(produto, chegou)` com o
 * produto que a API devolveu (o aviso usa a quantidade da RESPOSTA, não a prévia); `onInactive()` se o
 * produto foi removido (409); `onGone()` se já não existe (404).
 */
export function StockRestockForm({ item, withMoney, onDone, onInactive, onGone }) {
  const online = useOnlineStatus()
  const [formError, setFormError] = useState(null)
  const schema = useMemo(() => restockSchema({ current: item.quantity, withMoney }), [item.quantity, withMoney])
  const {
    register,
    handleSubmit,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { quantity: '', price: typeof item.unitPriceCents === 'number' ? formatMoneyInput(item.unitPriceCents) : '' },
  })
  const typed = useDebouncedValue(useWatch({ control, name: 'quantity' }) ?? '')
  const arriving = /^\d+$/.test(typed) ? Number(typed) : 0
  const preview = arriving >= 1 && item.quantity + arriving <= MAX_QUANTITY ? item.quantity + arriving : null

  async function onSubmit(values) {
    setFormError(null)
    const body = { quantity: Number(values.quantity) }
    const cents = withMoney ? parseMoney(values.price ?? '') : null

    if (cents !== null && cents !== item.unitPriceCents) {
      body.unitPriceCents = cents
    }

    try {
      onDone(await restockItem(item.id, body), body.quantity)
    } catch (error) {
      if (error.code === 'STOCK_ITEM_INACTIVE') {
        onInactive()
      } else if (error.status === 404) {
        onGone()
      } else {
        const details = error.code === 'VALIDATION_ERROR' && Array.isArray(error.details) ? error.details : []
        const mapped = details.map(({ field, message }) => ({ field: field === 'unitPriceCents' ? 'price' : field, message }))

        if (!applyFieldErrors(setError, mapped, ['quantity', 'price'])) {
          setFormError(error.code === 'VALIDATION_ERROR' ? stockContent.form.validation : describeStockFailure(error))
        }
      }
    }
  }

  return (
    <form className="stock-restock-form" noValidate onSubmit={handleSubmit(onSubmit)}>
      <p className="stock-restock-form__context">{content.now(formatQuantity(item.quantity, item.unit))}</p>
      <TextField
        label={content.quantity}
        hint={content.quantityHint}
        inputMode="numeric"
        autoComplete="off"
        error={errors.quantity?.message}
        {...withMask(quantityMask, register('quantity'))}
      />
      <output className="stock-restock-form__preview">{preview === null ? '' : content.preview(formatQuantity(preview, item.unit))}</output>
      {withMoney && <MoneyField label={content.price} hint={content.priceHint} error={errors.price?.message} {...register('price')} />}

      {formError && <Notice tone="error">{formError}</Notice>}

      <Button type="submit" variant="primary" busy={isSubmitting} busyLabel={content.submitting} disabled={!online}>
        {content.submit}
      </Button>
    </form>
  )
}
