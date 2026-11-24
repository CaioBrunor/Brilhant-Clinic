import { authContent } from '../content/auth.js'
import { errorMessages } from '../content/errors.js'

const { errors } = authContent

function plural(count, singular, pluralForm) {
  return `${count} ${count === 1 ? singular : pluralForm}`
}

/** Tempo de espera por extenso ("15 minutos"), arredondado para cima. Sem tempo válido, null. */
export function formatWait(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return null
  }

  if (seconds < 60) {
    return plural(Math.ceil(seconds), 'segundo', 'segundos')
  }

  if (seconds < 3600) {
    return plural(Math.ceil(seconds / 60), 'minuto', 'minutos')
  }

  return plural(Math.ceil(seconds / 3600), 'hora', 'horas')
}

/**
 * Mostra nos campos os erros do 422. Ignora campo desconhecido ou sem nome; o primeiro erro
 * recebe o foco. Devolve true se algum erro foi aplicado a um campo.
 */
export function applyFieldErrors(setError, fieldErrors, knownFields) {
  let applied = false

  for (const { field, message } of fieldErrors) {
    if (knownFields.includes(field)) {
      setError(field, { type: 'server', message }, { shouldFocus: !applied })
      applied = true
    }
  }

  return applied
}

/**
 * Traduz um erro da API em texto para a tela: `message` (aviso geral) e `fieldErrors`
 * (lista { field, message } do 422). As mensagens de credencial e de limite são fixas e não
 * dizem se a conta existe.
 */
export function describeAuthError(error) {
  const status = error?.status
  const code = error?.code

  if (code === 'INVALID_CREDENTIALS') {
    return { message: errors.invalidCredentials, fieldErrors: [] }
  }

  if (code === 'INVALID_RESET_CODE') {
    return { message: errors.invalidResetCode, fieldErrors: [] }
  }

  if (code === 'MAIL_UNAVAILABLE') {
    return { message: errors.mailUnavailable, fieldErrors: [] }
  }

  if (status === 429) {
    const wait = formatWait(error.retryAfter)
    const retry = wait ? `${errors.retryIn} ${wait}.` : errors.retryLater
    return { message: `${errors.tooManyAttempts} ${retry}`, fieldErrors: [] }
  }

  if (code === 'VALIDATION_ERROR') {
    return {
      message: errors.validationFallback,
      fieldErrors: Array.isArray(error.details) ? error.details : [],
    }
  }

  if (code === 'NETWORK_ERROR' || code === 'SERVER_UNAVAILABLE') {
    return { message: error.message, fieldErrors: [] }
  }

  return { message: errorMessages.unexpected, fieldErrors: [] }
}
