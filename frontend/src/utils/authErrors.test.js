import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../services/apiClient.js'
import { applyFieldErrors, describeAuthError, formatWait } from './authErrors.js'

describe('applyFieldErrors', () => {
  it('aplica os erros dos campos conhecidos e foca só o primeiro', () => {
    const setError = vi.fn()

    const applied = applyFieldErrors(
      setError,
      [
        { field: 'phone', message: 'Telefone inválido.' },
        { field: 'password', message: 'Senha curta.' },
        { field: 'role', message: 'Campo não permitido.' },
        { field: null, message: 'Sem campo.' },
      ],
      ['name', 'email', 'phone', 'password'],
    )

    expect(applied).toBe(true)
    expect(setError).toHaveBeenCalledTimes(2)
    expect(setError).toHaveBeenNthCalledWith(
      1,
      'phone',
      { type: 'server', message: 'Telefone inválido.' },
      { shouldFocus: true },
    )
    expect(setError).toHaveBeenNthCalledWith(
      2,
      'password',
      { type: 'server', message: 'Senha curta.' },
      { shouldFocus: false },
    )
  })

  it('devolve false quando nenhum erro cabe em um campo', () => {
    expect(applyFieldErrors(vi.fn(), [{ field: null, message: 'x' }], ['email'])).toBe(false)
  })
})

function apiError(status, code, message, extra = {}) {
  return new ApiError({ status, code, message, ...extra })
}

describe('formatWait', () => {
  it.each([
    [1, '1 segundo'],
    [45, '45 segundos'],
    [60, '1 minuto'],
    [61, '2 minutos'],
    [900, '15 minutos'],
    [3600, '1 hora'],
    [3601, '2 horas'],
  ])('%i s vira "%s"', (seconds, expected) => {
    expect(formatWait(seconds)).toBe(expected)
  })

  it('devolve null sem um tempo válido', () => {
    expect(formatWait(null)).toBeNull()
    expect(formatWait(0)).toBeNull()
    expect(formatWait(-5)).toBeNull()
    expect(formatWait(Number.NaN)).toBeNull()
  })
})

describe('describeAuthError', () => {
  it('401 mostra a mensagem genérica de credenciais', () => {
    const result = describeAuthError(apiError(401, 'INVALID_CREDENTIALS', 'qualquer'))

    expect(result.message).toBe('E-mail ou senha incorretos.')
    expect(result.fieldErrors).toEqual([])
  })

  it('429 mostra a mensagem e o tempo a partir do Retry-After', () => {
    const result = describeAuthError(
      apiError(429, 'TOO_MANY_ATTEMPTS', 'Muitas tentativas.', { retryAfter: 900 }),
    )

    expect(result.message).toBe('Muitas tentativas. Tente novamente em 15 minutos.')
  })

  it('429 sem Retry-After pede para tentar mais tarde', () => {
    const result = describeAuthError(apiError(429, 'TOO_MANY_REQUESTS', 'x', { retryAfter: null }))

    expect(result.message).toBe('Muitas tentativas. Tente novamente mais tarde.')
  })

  it('422 devolve os erros por campo e uma mensagem geral', () => {
    const details = [
      { field: 'phone', message: 'Informe um telefone brasileiro válido, com DDD.' },
      { field: 'password', message: 'A senha não pode ser igual ao nome.' },
    ]
    const result = describeAuthError(apiError(422, 'VALIDATION_ERROR', 'Dados inválidos.', { details }))

    expect(result.fieldErrors).toEqual(details)
  })

  it('422 sem details devolve lista vazia e uma mensagem que não aponta campos', () => {
    const result = describeAuthError(apiError(422, 'VALIDATION_ERROR', 'Dados inválidos.'))

    expect(result.fieldErrors).toEqual([])
    expect(result.message).not.toMatch(/destacad/)
    expect(result.message).toBe('Não foi possível processar os dados enviados. Tente novamente.')
  })

  it('422 com details que não é lista é tratado como vazio', () => {
    const result = describeAuthError(
      apiError(422, 'VALIDATION_ERROR', 'Dados inválidos.', { details: 'texto solto' }),
    )

    expect(result.fieldErrors).toEqual([])
  })

  it('falha de rede e servidor fora do ar usam a mensagem do cliente HTTP', () => {
    expect(
      describeAuthError(apiError(0, 'NETWORK_ERROR', 'Sem conexão com o servidor.')).message,
    ).toBe('Sem conexão com o servidor.')
    expect(
      describeAuthError(apiError(503, 'SERVER_UNAVAILABLE', 'Servidor fora do ar.')).message,
    ).toBe('Servidor fora do ar.')
  })

  it('erro que não é da API vira mensagem inesperada', () => {
    expect(describeAuthError(new Error('boom')).message).toBe('Algo deu errado. Tente novamente.')
  })
})
