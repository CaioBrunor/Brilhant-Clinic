import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { errorMessages } from '../../content/errors.js'
import { stockContent } from '../../content/stock.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { createItem, updateItem } from '../../services/stockApi.js'
import { applyFieldErrors, describeRateLimit, hasOwnMessage, isForbidden } from '../../utils/apiErrors.js'
import { buildItemChanges, stockItemSchema } from '../../utils/stockSchemas.js'
import { Button } from '../Button/Button.jsx'
import { CheckboxField } from '../CheckboxField/CheckboxField.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { TextField } from '../TextField/TextField.jsx'
import './StockItemForm.css'

const content = stockContent.form

function describeFailure(error) {
  if (error.status === 429) {
    return describeRateLimit(error)
  }

  if (isForbidden(error)) {
    return stockContent.errors.forbidden
  }

  if (error.code === 'VALIDATION_ERROR') {
    return content.validation
  }

  if (hasOwnMessage(error)) {
    return error.message
  }

  return errorMessages.unexpected
}

/**
 * Formulário do item de estoque, dentro da folha (docs/design-painel-administrativo.md, 7.9). Sem
 * `item`, inclui (só o nome); com `item`, edita o nome e a caixa "Item ativo" (manda só o que
 * mudou). Nome repetido: o erro aparece no campo. `onSaved(item, 'created' | 'updated' | 'unchanged')`
 * quando terminou; `onGone()` se o item já não existe.
 */
export function StockItemForm({ item, onSaved, onGone }) {
  const online = useOnlineStatus()
  const [formError, setFormError] = useState(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(stockItemSchema),
    defaultValues: { name: item?.name ?? '', active: item?.active ?? true },
  })

  async function onSubmit(values) {
    setFormError(null)

    try {
      if (!item) {
        onSaved(await createItem({ name: values.name }), 'created')
        return
      }

      const changes = buildItemChanges(values, item)

      if (Object.keys(changes).length === 0) {
        onSaved(item, 'unchanged')
        return
      }

      onSaved(await updateItem(item.id, changes), 'updated')
    } catch (error) {
      if (error.code === 'STOCK_ITEM_EXISTS') {
        setError('name', { type: 'server', message: content.exists }, { shouldFocus: true })
      } else if (error.status === 404) {
        onGone()
      } else {
        const details = error.code === 'VALIDATION_ERROR' && Array.isArray(error.details) ? error.details : []

        if (!applyFieldErrors(setError, details, ['name'])) {
          setFormError(describeFailure(error))
        }
      }
    }
  }

  return (
    <form className="stock-item-form" noValidate onSubmit={handleSubmit(onSubmit)}>
      <TextField
        label={content.name}
        hint={content.nameHint}
        maxLength={80}
        autoComplete="off"
        error={errors.name?.message}
        {...register('name')}
      />

      {item && <CheckboxField label={content.active} hint={content.activeHint} {...register('active')} />}

      {formError && <Notice tone="error">{formError}</Notice>}

      <Button type="submit" variant="primary" busy={isSubmitting} busyLabel={content.submitting} disabled={!online}>
        {content.submit}
      </Button>
    </form>
  )
}
