import { zodResolver } from '@hookform/resolvers/zod'
import { ArchiveRestore } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { DEFAULT_UNIT, stockContent } from '../../content/stock.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { fetchServices } from '../../services/appointmentsApi.js'
import { createItem, updateItem } from '../../services/stockApi.js'
import { applyFieldErrors } from '../../utils/apiErrors.js'
import { quantityMask, withMask } from '../../utils/inputMask.js'
import { formatMoneyInput } from '../../utils/money.js'
import { describeStockFailure, findByName, formatQuantity } from '../../utils/stock.js'
import { buildCreateBody, buildItemChanges, productSchema, validateUsage } from '../../utils/stockSchemas.js'
import { Button } from '../Button/Button.jsx'
import { MoneyField } from '../MoneyField/MoneyField.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { SelectField } from '../SelectField/SelectField.jsx'
import { StockUsageFields } from '../StockUsageFields/StockUsageFields.jsx'
import { TextField } from '../TextField/TextField.jsx'
import './StockItemForm.css'

const content = stockContent.form
const FIELDS = ['name', 'unit', 'quantity', 'price']
const FIELD_ALIASES = { unitPriceCents: 'price' }

// O 422 do servidor diz que algum campo não passou; nas demais falhas vale o texto comum do estoque.
const describeFailure = (error) => (error.code === 'VALIDATION_ERROR' ? content.validation : describeStockFailure(error))

// O que já está ligado no produto: `{ idDoProcedimento: { on: true, per } }`.
const usageOf = (item) =>
  Object.fromEntries((item?.usage ?? []).map((use) => [use.serviceId, { on: true, per: String(use.perAppointment) }]))

/**
 * Formulário do produto de estoque, dentro da folha (docs/design-painel-administrativo.md, 7.9.2). Sem
 * `item`, adiciona: nome, unidade, quantidade que tem agora, valor (só com `withMoney`, quem vê dinheiro) e
 * "Usado nos procedimentos". Com `item`, edita: nome, unidade, valor (esvaziar limpa) e os usos; a quantidade
 * NÃO se edita aqui (aparece só como texto: muda por Repor ou Corrigir, para ficar no histórico). Manda só o
 * que mudou. Nome repetido: o erro aparece no campo; se o repetido é um produto removido (`removed`), a folha
 * oferece "Restaurar". `onSaved(item, 'created' | 'updated' | 'restored' | 'unchanged')`; `onGone()` se o
 * produto já não existe.
 */
export function StockItemForm({ item, removed, withMoney, onSaved, onGone }) {
  const online = useOnlineStatus()
  const adding = !item
  const [formError, setFormError] = useState(null)
  // O produto removido que tem o nome digitado: o servidor reserva o nome, então só dá para restaurá-lo.
  const [restorable, setRestorable] = useState(null)
  const [restoring, setRestoring] = useState(false)
  const [usage, setUsage] = useState(() => usageOf(item))
  const [usageErrors, setUsageErrors] = useState({})
  const services = useApiResource((signal) => fetchServices(signal), 'stock-services')
  const schema = useMemo(() => productSchema({ adding, withMoney }), [adding, withMoney])
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: item?.name ?? '',
      unit: item?.unit ?? DEFAULT_UNIT,
      quantity: '',
      price: typeof item?.unitPriceCents === 'number' ? formatMoneyInput(item.unitPriceCents) : '',
    },
  })
  const activeServices = useMemo(() => (services.data ?? []).filter((service) => service.active), [services.data])
  const usageReady = services.status === 'ready'
  // As linhas só dos procedimentos ativos que a tela mostrou: um uso de procedimento inativo não é enviado.
  const rows = Object.fromEntries(activeServices.map((service) => [service.id, usage[service.id] ?? { on: false, per: '1' }]))
  const [unit, setUnit] = useState(item?.unit ?? DEFAULT_UNIT)

  function reportFailure(error) {
    if (error.status === 404) {
      onGone()
      return
    }

    setFormError(describeFailure(error))
  }

  async function onSubmit(values) {
    setFormError(null)
    setRestorable(null)
    const problems = usageReady ? validateUsage(rows) : {}

    setUsageErrors(problems)

    if (Object.keys(problems).length > 0) {
      return
    }

    try {
      if (adding) {
        onSaved(await createItem(buildCreateBody(values, usageReady ? rows : {}, { withMoney })), 'created')
        return
      }

      const changes = buildItemChanges(values, usageReady ? rows : null, item, { withMoney })

      if (Object.keys(changes).length === 0) {
        onSaved(item, 'unchanged')
        return
      }

      onSaved(await updateItem(item.id, changes), 'updated')
    } catch (error) {
      if (error.code === 'STOCK_ITEM_EXISTS') {
        const match = findByName(removed, values.name)

        setRestorable(match)
        setError(
          'name',
          { type: 'server', message: match ? content.existsRemoved(match.name) : content.exists },
          { shouldFocus: true },
        )
      } else if (error.status === 404) {
        onGone()
      } else {
        const details = error.code === 'VALIDATION_ERROR' && Array.isArray(error.details) ? error.details : []
        const mapped = details.map(({ field, message }) => ({ field: FIELD_ALIASES[field] ?? field, message }))

        if (!applyFieldErrors(setError, mapped, FIELDS)) {
          setFormError(describeFailure(error))
        }
      }
    }
  }

  async function restore() {
    setFormError(null)
    setRestoring(true)

    try {
      onSaved(await updateItem(restorable.id, { active: true }), 'restored')
    } catch (error) {
      setRestoring(false)
      reportFailure(error)
    }
  }

  const unitRegistration = register('unit')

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

      {restorable && (
        <Button icon={ArchiveRestore} busy={restoring} busyLabel={content.restoring} disabled={!online} onClick={restore}>
          {content.restore(restorable.name)}
        </Button>
      )}

      <SelectField
        label={content.unit}
        hint={content.unitHint}
        error={errors.unit?.message}
        {...unitRegistration}
        onChange={(event) => {
          setUnit(event.target.value)
          unitRegistration.onChange(event)
        }}
      >
        {stockContent.unitOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </SelectField>

      {adding ? (
        <TextField
          label={content.quantity}
          hint={content.quantityHint}
          inputMode="numeric"
          autoComplete="off"
          error={errors.quantity?.message}
          {...withMask(quantityMask, register('quantity'))}
        />
      ) : (
        <p className="stock-item-form__quantity">
          {item.quantityKnown ? content.quantityNow(formatQuantity(item.quantity, item.unit)) : content.quantityUnknown}
        </p>
      )}

      {withMoney && <MoneyField label={content.price} hint={content.priceHint} error={errors.price?.message} {...register('price')} />}

      <StockUsageFields
        services={activeServices}
        status={services.status}
        rows={rows}
        errors={usageErrors}
        unit={unit}
        disabled={isSubmitting}
        onChange={(serviceId, change) =>
          setUsage((current) => ({ ...current, [serviceId]: { ...(current[serviceId] ?? { on: false, per: '1' }), ...change } }))
        }
        onRetry={services.reload}
      />

      {formError && <Notice tone="error">{formError}</Notice>}

      <div className="stock-item-form__submit">
        <Button
          type="submit"
          variant="primary"
          busy={isSubmitting}
          busyLabel={adding ? content.submittingNew : content.submittingEdit}
          disabled={!online}
        >
          {adding ? content.submitNew : content.submitEdit}
        </Button>
      </div>
    </form>
  )
}
