import { schedulingContent } from '../content/scheduling.js'
import { errorMessages } from '../content/errors.js'
import { formatWait } from './authErrors.js'

const { errors } = schedulingContent

const MESSAGES_BY_CODE = {
  SLOT_UNAVAILABLE: errors.slotUnavailable,
  APPOINTMENT_LIMIT: errors.appointmentLimit,
  VALIDATION_ERROR: errors.validation,
  CANCEL_WINDOW_CLOSED: errors.cancelWindowClosed,
  NOT_CANCELLABLE: errors.notCancellable,
  NOT_FOUND: errors.notFound,
  FACE_REGIONS_CHANGED: errors.regionsChanged,
}

/**
 * Texto para a tela a partir de um erro da API de agenda. Falha de rede e servidor fora do ar
 * já trazem mensagem própria; o que não for reconhecido vira o aviso genérico, sem detalhes.
 */
export function describeSchedulingError(error) {
  if (error?.status === 429) {
    const wait = formatWait(error.retryAfter)
    return `${errors.tooManyRequests} ${wait ? `${errors.retryIn} ${wait}.` : errors.retryLater}`
  }

  if (MESSAGES_BY_CODE[error?.code]) {
    return MESSAGES_BY_CODE[error.code]
  }

  if (error?.code === 'NETWORK_ERROR' || error?.code === 'SERVER_UNAVAILABLE') {
    return error.message
  }

  return errorMessages.unexpected
}
