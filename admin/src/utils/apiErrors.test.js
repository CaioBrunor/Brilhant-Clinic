import { describe, expect, it } from 'vitest'
import { errorMessages } from '../content/errors.js'
import { ApiError } from '../services/apiClient.js'
import { applyFieldErrors, describeRateLimit, formatWait, hasOwnMessage, isForbidden } from './apiErrors.js'

describe('formatWait', () => {
  it.each([
    [30, '30 segundos'],
    [1, '1 segundo'],
    [60, '1 minuto'],
    [840, '14 minutos'],
    [61, '2 minutos'],
    [3600, '1 hora'],
    [7300, '3 horas'],
  ])('%i s vira "%s"', (seconds, text) => {
    expect(formatWait(seconds)).toBe(text)
  })

  it.each([null, undefined, 0, -5, Number.NaN])('sem tempo válido (%s) devolve null', (value) => {
    expect(formatWait(value)).toBeNull()
  })
})

describe('describeRateLimit', () => {
  it('diz o tempo de espera quando a API informa o Retry-After', () => {
    const error = new ApiError({ status: 429, code: 'TOO_MANY_ATTEMPTS', message: 'x', retryAfter: 840 })

    expect(describeRateLimit(error)).toBe('Muitas tentativas. Tente de novo em 14 minutos.')
  })

  it('sem Retry-After, manda tentar mais tarde', () => {
    const error = new ApiError({ status: 429, code: 'TOO_MANY_REQUESTS', message: 'x' })

    expect(describeRateLimit(error)).toBe(`${errorMessages.tooManyAttempts} ${errorMessages.retryLater}`)
  })
})

describe('applyFieldErrors', () => {
  it('mostra no campo o erro do 422 e foca só o primeiro', () => {
    const calls = []
    const setError = (...args) => calls.push(args)

    const applied = applyFieldErrors(
      setError,
      [
        { field: 'password', message: 'Muito curta.' },
        { field: 'code', message: 'Inválido.' },
        { field: 'desconhecido', message: 'Ignorado.' },
      ],
      ['password', 'code'],
    )

    expect(applied).toBe(true)
    expect(calls).toEqual([
      ['password', { type: 'server', message: 'Muito curta.' }, { shouldFocus: true }],
      ['code', { type: 'server', message: 'Inválido.' }, { shouldFocus: false }],
    ])
  })

  it('sem campo conhecido, não aplica nada', () => {
    expect(applyFieldErrors(() => {}, [{ field: 'x', message: 'y' }], ['password'])).toBe(false)
  })
})

describe('isForbidden e hasOwnMessage', () => {
  it('403 de permissão é "proibido"; 403 de origem recusada não', () => {
    expect(isForbidden({ status: 403, code: 'FORBIDDEN' })).toBe(true)
    expect(isForbidden({ status: 403, code: 'FORBIDDEN_ORIGIN' })).toBe(false)
    expect(isForbidden({ status: 401, code: 'UNAUTHENTICATED' })).toBe(false)
  })

  it('comunicação e origem recusada trazem a mensagem pronta; o resto não', () => {
    for (const code of ['NETWORK_ERROR', 'SERVER_UNAVAILABLE', 'FORBIDDEN_ORIGIN']) {
      expect(hasOwnMessage({ code })).toBe(true)
    }

    for (const code of ['FORBIDDEN', 'VALIDATION_ERROR', 'INTERNAL_ERROR', 'UNEXPECTED_ERROR']) {
      expect(hasOwnMessage({ code })).toBe(false)
    }
  })
})
