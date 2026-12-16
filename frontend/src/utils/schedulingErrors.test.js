import { describe, expect, it } from 'vitest'
import { ApiError } from '../services/apiClient.js'
import { describeSchedulingError } from './schedulingErrors.js'

const apiError = (status, code, extra = {}) =>
  new ApiError({ status, code, message: 'texto da API', ...extra })

describe('describeSchedulingError', () => {
  it('explica o horário que acabou de ser reservado', () => {
    expect(describeSchedulingError(apiError(409, 'SLOT_UNAVAILABLE'))).toMatch(/acabou de ser reservado/)
  })

  it('avisa que os valores das regiões foram atualizados, para conferir antes de agendar', () => {
    expect(describeSchedulingError(apiError(409, 'FACE_REGIONS_CHANGED'))).toBe(
      'Os valores das regiões foram atualizados. Confira antes de agendar.',
    )
  })

  it('explica o limite de agendamentos ativos', () => {
    expect(describeSchedulingError(apiError(409, 'APPOINTMENT_LIMIT'))).toMatch(/limite/)
  })

  it('manda o paciente falar com a clínica quando o prazo de cancelar passou', () => {
    expect(describeSchedulingError(apiError(409, 'CANCEL_WINDOW_CLOSED'))).toMatch(/WhatsApp/)
  })

  it('mostra o tempo de espera do 429', () => {
    expect(describeSchedulingError(apiError(429, 'TOO_MANY_REQUESTS', { retryAfter: 600 }))).toBe(
      'Muitas tentativas. Tente novamente em 10 minutos.',
    )
  })

  it('usa a mensagem de falha de comunicação e o aviso genérico para o resto', () => {
    expect(describeSchedulingError(apiError(0, 'NETWORK_ERROR'))).toBe('texto da API')
    expect(describeSchedulingError(apiError(500, 'INTERNAL', { message: 'segredo interno' }))).toBe(
      'Algo deu errado. Tente novamente.',
    )
  })
})
