import { anamnesisContent } from '../content/anamnesis.js'
import { errorMessages } from '../content/errors.js'
import { describeConflict, describeRateLimit, hasOwnMessage, isForbidden } from './apiErrors.js'

/**
 * A mensagem de uma chamada da anamnese que falhou. O 503 `ANAMNESIS_UNAVAILABLE` (as chaves da cifra
 * não conferiram na subida) e os 409 da anamnese têm texto próprio (pelo código). Nada da requisição entra no texto.
 */
export function describeAnamnesisFailure(error, fallback = errorMessages.unexpected) {
  if (error.status === 429) {
    return describeRateLimit(error, errorMessages.tooManyRequests)
  }

  const conflict = describeConflict(error)

  if (conflict) {
    return conflict
  }

  if (isForbidden(error)) {
    return anamnesisContent.noPermission
  }

  if (hasOwnMessage(error)) {
    return error.message
  }

  return fallback
}
