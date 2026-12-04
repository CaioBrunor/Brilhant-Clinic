import { describe, expect, it } from 'vitest'
import { ApiError } from '../services/apiClient.js'
import { describeReauthError } from './reauthErrors.js'

const error = (props) => new ApiError({ message: 'x', ...props })

describe('describeReauthError', () => {
  it('código do app recusado: mensagem fixa e marca que a ajuda de "sem o app" cabe aqui', () => {
    expect(describeReauthError(error({ status: 401, code: 'REAUTH_FAILED' }))).toEqual({
      message: 'Código incorreto. Tente de novo.',
      lostApp: true,
    })
  })

  it('429: diz quanto esperar', () => {
    expect(describeReauthError(error({ status: 429, code: 'TOO_MANY_ATTEMPTS', retryAfter: 900 }))).toEqual({
      message: 'Muitas tentativas. Tente de novo em 15 minutos.',
      lostApp: false,
    })
  })

  it('422: pede para conferir os campos', () => {
    expect(describeReauthError(error({ status: 422, code: 'VALIDATION_ERROR' })).message).toBe(
      'Confira os campos e tente de novo.',
    )
  })

  it('falha de rede e servidor fora do ar: a mensagem da própria falha', () => {
    expect(describeReauthError(error({ status: 0, code: 'NETWORK_ERROR', message: 'Sem rede.' })).message).toBe('Sem rede.')
    expect(describeReauthError(error({ status: 503, code: 'SERVER_UNAVAILABLE', message: 'Fora do ar.' })).message).toBe('Fora do ar.')
  })

  it('qualquer outro erro vira a mensagem genérica', () => {
    expect(describeReauthError(error({ status: 500, code: 'WHATEVER' })).message).toBe('Algo deu errado. Tente novamente.')
  })
})
