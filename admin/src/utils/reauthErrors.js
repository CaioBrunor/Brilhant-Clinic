import { accountContent } from '../content/account.js'
import { errorMessages } from '../content/errors.js'
import { describeRateLimit, hasOwnMessage } from './apiErrors.js'

/**
 * Texto de uma falha nas ações que pedem o código do app (trocar a senha, gerar códigos,
 * encerrar sessões). `lostApp` é true quando o código foi recusado: só então cabe a dica de quem
 * perdeu o app. O código de recuperação nunca vale aqui (docs/painel-administrativo.md, 8.2).
 */
export function describeReauthError(error) {
  if (error.code === 'REAUTH_FAILED') {
    return { message: accountContent.errors.reauthFailed, lostApp: true }
  }

  if (error.status === 429) {
    return { message: describeRateLimit(error), lostApp: false }
  }

  if (error.code === 'VALIDATION_ERROR') {
    return { message: accountContent.errors.validation, lostApp: false }
  }

  if (hasOwnMessage(error)) {
    return { message: error.message, lostApp: false }
  }

  return { message: errorMessages.unexpected, lostApp: false }
}
