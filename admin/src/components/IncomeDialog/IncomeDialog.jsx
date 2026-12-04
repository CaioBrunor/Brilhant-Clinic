import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { errorMessages } from '../../content/errors.js'
import { incomeContent } from '../../content/finance.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { runAppointmentAction } from '../../services/appointmentsApi.js'
import { fetchIncome, saveIncome } from '../../services/financeApi.js'
import { applyFieldErrors, hasOwnMessage, isForbidden } from '../../utils/apiErrors.js'
import { closeDialog } from '../../utils/dialog.js'
import { formatMoneyInput, parseMoney } from '../../utils/money.js'
import { Button } from '../Button/Button.jsx'
import { ModalDialog } from '../ModalDialog/ModalDialog.jsx'
import { MoneyField } from '../MoneyField/MoneyField.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { Skeleton } from '../Skeleton/Skeleton.jsx'
import './IncomeDialog.css'

const content = incomeContent
const messages = content.validation
const STALE_CODES = ['INVALID_TRANSITION', 'NOT_FOUND']

const amountSchema = z.object({
  amount: z
    .string()
    .trim()
    .min(1, { error: messages.required, abort: true })
    .refine((value) => parseMoney(value) !== null, messages.invalid),
})

function describeFailure(error) {
  if (error.code === 'OUTCOME_TOO_EARLY') {
    return content.errors.tooEarly
  }

  if (isForbidden(error)) {
    return content.errors.forbidden
  }

  if (error.code === 'VALIDATION_ERROR') {
    return content.errors.validation
  }

  if (hasOwnMessage(error)) {
    return error.message
  }

  return errorMessages.unexpected
}

// O campo nasce com o que já foi informado (corrigir) ou com o preço do procedimento (concluir); sem
// nenhum dos dois, vazio. Nunca um valor inventado.
function initialAmount({ entry, suggestedAmountCents }) {
  const cents = entry?.amountCents ?? suggestedAmountCents

  return cents === null || cents === undefined ? '' : formatMoneyInput(cents)
}

function IncomeForm({ appointment, mode, income, onDone, onConflict }) {
  const online = useOnlineStatus()
  const [failure, setFailure] = useState(null)
  const [pending, setPending] = useState(null)
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors },
  } = useForm({ resolver: zodResolver(amountSchema), defaultValues: { amount: initialAmount(income) } })
  const concludes = mode === 'conclude'
  const labels = concludes ? content.conclude : content.correct
  const busy = pending !== null

  // O campo recebe o foco assim que o valor chega (o diálogo abriu antes, com o valor ainda carregando).
  useEffect(() => {
    setFocus('amount')
  }, [setFocus])

  // `action` é o que o aviso de resultado diz: concluir ("complete") ou só informar o valor.
  async function run(kind, action, request) {
    setFailure(null)
    setPending(kind)

    try {
      onDone(await request(), action)
    } catch (error) {
      if (STALE_CODES.includes(error.code)) {
        onConflict()
        return
      }

      const details = error.code === 'VALIDATION_ERROR' && Array.isArray(error.details) ? error.details : []
      const mapped = details.map(({ field, message }) => ({ field: field === 'amountCents' ? 'amount' : field, message }))

      if (!applyFieldErrors(setError, mapped, ['amount'])) {
        setFailure(describeFailure(error))
      }

      setPending(null)
    }
  }

  const submit = handleSubmit(({ amount }) =>
    run('save', concludes ? 'complete' : 'reportIncome', async () => {
      const { appointment: updated } = await saveIncome(appointment.id, { amountCents: parseMoney(amount) })

      return updated
    }),
  )

  return (
    <form className="income-dialog__form" noValidate onSubmit={submit}>
      <p className="income-dialog__text">{concludes ? content.text : content.correctText}</p>
      <MoneyField label={content.amountLabel} error={errors.amount?.message} {...register('amount')} />
      {failure && <Notice tone="error">{failure}</Notice>}
      <div className="income-dialog__actions">
        <Button variant="secondary" disabled={busy} onClick={closeDialog}>
          {content.back}
        </Button>
        {concludes && (
          <Button
            variant="ghost"
            busy={pending === 'later'}
            busyLabel={content.later}
            disabled={!online || busy}
            onClick={() => run('later', 'complete', () => runAppointmentAction('complete', appointment.id))}
          >
            {content.later}
          </Button>
        )}
        <Button
          type="submit"
          variant="primary"
          busy={pending === 'save'}
          busyLabel={labels.busy}
          disabled={!online || busy}
        >
          {labels.confirm}
        </Button>
      </div>
    </form>
  )
}

/**
 * Diálogo de valor (docs/design-painel-administrativo.md, 7.4, e resposta 6 da seção 12.1). É o
 * único lugar, fora do Financeiro, em que a proprietária informa dinheiro.
 * - `mode="conclude"`: a consulta confirmada que já terminou. "Marcar como realizada" grava o valor
 *   e conclui, numa chamada só (o servidor faz as duas coisas numa transação); "Informar depois"
 *   marca como realizada SEM valor (a consulta vai para "Consultas sem valor informado").
 * - `mode="correct"`: a consulta já realizada. Cria ou corrige o valor.
 * O campo vem preenchido com o preço do procedimento (ou o valor já informado) e fica vazio quando
 * não há preço. Aceita 0 ("sem cobrança"). Pagamento continua fora do sistema: é registro interno.
 * `onDone(consulta, ação)` com a ação 'complete' (concluiu) ou 'reportIncome' (só o valor);
 * `onConflict()` no 409; `onClose` ao fechar.
 */
export function IncomeDialog({ appointment, mode, onDone, onConflict, onClose }) {
  const income = useApiResource((signal) => fetchIncome(appointment.id, signal), appointment.id)

  return (
    <ModalDialog title={incomeContent.title} onClose={onClose}>
      {income.status === 'loading' && (
        <div className="income-dialog__loading" aria-busy="true">
          <output className="visually-hidden">{content.loading}</output>
          <Skeleton size="long" />
          <Skeleton />
        </div>
      )}

      {income.status === 'error' && (
        <div className="income-dialog__error">
          <Notice tone="error">{content.loadFailed}</Notice>
          <div className="income-dialog__actions">
            <Button onClick={closeDialog}>{content.back}</Button>
            <Button variant="primary" onClick={income.reload}>
              {content.retry}
            </Button>
          </div>
        </div>
      )}

      {income.status === 'ready' && (
        <IncomeForm
          appointment={appointment}
          mode={mode}
          income={income.data}
          onDone={onDone}
          onConflict={onConflict}
        />
      )}
    </ModalDialog>
  )
}
