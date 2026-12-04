import { useState } from 'react'
import { detailContent } from '../../content/agenda.js'
import { errorMessages } from '../../content/errors.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { runAppointmentAction } from '../../services/appointmentsApi.js'
import { describeWhen, resolveAction } from '../../utils/appointmentActions.js'
import { ConfirmDialog } from '../ConfirmDialog/ConfirmDialog.jsx'
import { hasOwnMessage, isForbidden } from '../../utils/apiErrors.js'

// 409 por estado e 404 dizem a mesma coisa: a consulta já não está como a tela mostrava.
const STALE_CODES = ['INVALID_TRANSITION', 'NOT_FOUND']

function describeFailure(error) {
  if (error.code === 'OUTCOME_TOO_EARLY') {
    return detailContent.tooEarly
  }

  if (isForbidden(error)) {
    return detailContent.forbidden
  }

  if (hasOwnMessage(error)) {
    return error.message
  }

  return errorMessages.unexpected
}

/**
 * Diálogo de uma ação sobre uma consulta (confirmar, recusar, compareceu...). Mostra o que vai
 * acontecer, com o nome e o horário, e só chama a API quando a pessoa confirma e há conexão.
 * - Sucesso: `onDone(consultaAtualizada)`.
 * - 409 (a consulta mudou) ou 404: `onConflict()` — quem chamou recarrega e avisa "Esta consulta
 *   foi atualizada por outra pessoa."
 * - Qualquer outra falha fica dentro do diálogo, que continua aberto para tentar de novo.
 * Nenhuma ação leva valor em dinheiro.
 */
export function ActionDialog({ action, appointment, staffRole, onDone, onConflict, onClose }) {
  const online = useOnlineStatus()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const content = resolveAction(action, staffRole)

  async function confirm() {
    setBusy(true)
    setError(null)

    try {
      onDone(await runAppointmentAction(action, appointment.id))
    } catch (failure) {
      if (STALE_CODES.includes(failure.code)) {
        onConflict()
      } else {
        setError(describeFailure(failure))
        setBusy(false)
      }
    }
  }

  return (
    <ConfirmDialog
      title={content.title}
      text={content.text(appointment.patient.name, describeWhen(appointment))}
      confirmLabel={content.confirmLabel}
      busyLabel={content.busyLabel}
      keepLabel={content.keepLabel}
      hard={content.hard}
      busy={busy}
      error={error}
      offline={!online}
      onConfirm={confirm}
      onClose={onClose}
    />
  )
}
