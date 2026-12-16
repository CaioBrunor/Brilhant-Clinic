import { conflictMessages, errorMessages } from '../content/errors.js'

function plural(count, singular, pluralForm) {
  return `${count} ${count === 1 ? singular : pluralForm}`
}

/** Tempo de espera por extenso ("14 minutos"), arredondado para cima. Sem tempo válido, null. */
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
 * Texto do 429: "Muitas tentativas. Tente de novo em 14 minutos." (a espera vem do Retry-After).
 * `lead` troca a frase de abertura (a carga das telas diz "pedidos", não "tentativas").
 */
export function describeRateLimit(error, lead = errorMessages.tooManyAttempts) {
  const wait = formatWait(error.retryAfter)
  const retry = wait ? `${errorMessages.retryIn} ${wait}.` : errorMessages.retryLater

  return `${lead} ${retry}`
}

/**
 * Mensagem de uma carga que falhou: no 429 (limite de requisições), diz que houve pedidos demais e quanto
 * esperar; nas outras falhas, o texto da tela (`fallback`). Único lugar: as telas só passam o seu texto.
 */
export function describeLoadFailure(error, fallback) {
  return error?.status === 429 ? describeRateLimit(error, errorMessages.tooManyRequests) : fallback
}

/**
 * Mostra nos campos os erros do 422 (`{ field, message }`). Ignora campo desconhecido; o primeiro
 * erro recebe o foco. Devolve true se algum erro foi aplicado a um campo.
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

/** 403 de falta de permissão. O 403 FORBIDDEN_ORIGIN (origem não confere) NÃO é isto: tem mensagem própria. */
export const isForbidden = (error) => error.status === 403 && error.code !== 'FORBIDDEN_ORIGIN'

/** Falhas cuja mensagem (`error.message`) já é a que a tela deve mostrar: comunicação e origem recusada. */
export const hasOwnMessage = (error) =>
  ['NETWORK_ERROR', 'SERVER_UNAVAILABLE', 'FORBIDDEN_ORIGIN'].includes(error.code)

/**
 * Texto próprio dos códigos novos de 2026-12-07 (gasto fixo, regiões, anamnese, sistema ocupado), ou
 * null quando o código não é um deles: a tela usa então o texto que já tinha.
 */
export function describeConflict(error) {
  return Object.hasOwn(conflictMessages, error?.code) ? conflictMessages[error.code] : null
}
