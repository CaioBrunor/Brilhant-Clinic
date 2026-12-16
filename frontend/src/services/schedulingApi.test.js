import { z } from 'zod'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './apiClient.js'
import {
  cancelAppointment,
  createAppointment,
  fetchAppointments,
  fetchAvailability,
  fetchAvailabilityDays,
  fetchPendingRating,
  fetchServices,
  sendRating,
} from './schedulingApi.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

function stubFetch(response) {
  const mock = vi.fn(async () => response)
  vi.stubGlobal('fetch', mock)
  return mock
}

async function captureError(promise) {
  try {
    await promise
  } catch (error) {
    return error
  }
  throw new Error('A chamada deveria ter falhado.')
}

const appointment = {
  id: 'a1',
  status: 'REQUESTED',
  startsAt: '2026-11-20T17:00:00.000Z',
  endsAt: '2026-11-20T18:00:00.000Z',
  service: { id: 's1', name: 'Botox' },
  professional: { id: 'p1', name: 'Brunna Emanuelly' },
  canCancel: true,
  cancelDeadline: '2026-11-19T17:00:00.000Z',
}

describe('schedulingApi: chamadas', () => {
  it('monta a consulta de dias com o procedimento só quando ele foi escolhido', async () => {
    const mock = vi.fn(async () =>
      json({ data: { days: [{ date: '2026-11-20', available: true }] } }),
    )
    vi.stubGlobal('fetch', mock)

    await fetchAvailabilityDays({ from: '2026-11-18', to: '2026-11-30' })
    await fetchAvailabilityDays({ from: '2026-11-18', to: '2026-11-30', serviceId: 's1' })

    expect(mock.mock.calls[0][0]).toBe('/api/availability/days?from=2026-11-18&to=2026-11-30')
    expect(mock.mock.calls[1][0]).toBe(
      '/api/availability/days?from=2026-11-18&to=2026-11-30&serviceId=s1',
    )
  })

  it('pede os horários de um dia e procedimento', async () => {
    const slots = [
      { startsAt: '2026-11-20T12:00:00.000Z', time: '09:00', professionalId: 'p1', available: true },
    ]
    const mock = stubFetch(json({ data: { slots } }))

    await expect(fetchAvailability({ date: '2026-11-20', serviceId: 's1' })).resolves.toEqual(slots)
    expect(mock.mock.calls[0][0]).toBe('/api/availability?date=2026-11-20&serviceId=s1')
  })

  it('cria o agendamento com POST e os três campos do contrato', async () => {
    const mock = stubFetch(json({ data: { appointment } }, 201))

    const created = await createAppointment({
      serviceId: 's1',
      professionalId: 'p1',
      startsAt: appointment.startsAt,
    })

    expect(created).toEqual({ ...appointment, faceRegions: [], faceRegionsDeferred: false })
    const [path, options] = mock.mock.calls[0]
    expect(path).toBe('/api/appointments')
    expect(options.method).toBe('POST')
    expect(JSON.parse(options.body)).toEqual({
      serviceId: 's1',
      professionalId: 'p1',
      startsAt: appointment.startsAt,
    })
  })

  it('envia só as chaves das regiões escolhidas, nunca o preço', async () => {
    const mock = stubFetch(json({ data: { appointment } }, 201))

    await createAppointment({
      serviceId: 's1',
      professionalId: 'p1',
      startsAt: appointment.startsAt,
      faceRegions: ['testa', 'boca'],
    })

    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({
      serviceId: 's1',
      professionalId: 'p1',
      startsAt: appointment.startsAt,
      faceRegions: ['testa', 'boca'],
      displayedTotalCents: null,
    })
  })

  it('envia o total mostrado na tela, só para o servidor conferir', async () => {
    const mock = stubFetch(json({ data: { appointment } }, 201))

    await createAppointment({
      serviceId: 's1',
      professionalId: 'p1',
      startsAt: appointment.startsAt,
      faceRegions: ['testa'],
      displayedTotalCents: 60000,
    })

    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({
      serviceId: 's1',
      professionalId: 'p1',
      startsAt: appointment.startsAt,
      faceRegions: ['testa'],
      displayedTotalCents: 60000,
    })
  })

  it('sem preço em nenhuma região, o total vai como null (o servidor exige o campo)', async () => {
    const mock = stubFetch(json({ data: { appointment } }, 201))

    await createAppointment({
      serviceId: 's1',
      professionalId: 'p1',
      startsAt: appointment.startsAt,
      faceRegions: ['boca'],
      displayedTotalCents: null,
    })

    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({
      serviceId: 's1',
      professionalId: 'p1',
      startsAt: appointment.startsAt,
      faceRegions: ['boca'],
      displayedTotalCents: null,
    })
  })

  it('sem regiões, o total nunca vai (o servidor o recusa)', async () => {
    const mock = stubFetch(json({ data: { appointment } }, 201))

    await createAppointment({
      serviceId: 's1',
      professionalId: 'p1',
      startsAt: appointment.startsAt,
      faceRegionsDeferred: true,
      displayedTotalCents: 60000,
    })

    expect(JSON.parse(mock.mock.calls[0][1].body)).not.toHaveProperty('displayedTotalCents')
  })

  it('envia faceRegionsDeferred quando a paciente prefere decidir na consulta', async () => {
    const mock = stubFetch(json({ data: { appointment } }, 201))

    await createAppointment({
      serviceId: 's1',
      professionalId: 'p1',
      startsAt: appointment.startsAt,
      faceRegionsDeferred: true,
    })

    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({
      serviceId: 's1',
      professionalId: 'p1',
      startsAt: appointment.startsAt,
      faceRegionsDeferred: true,
    })
  })

  it('devolve as regiões do pedido guardado, só com chave e nome', async () => {
    stubFetch(
      json({
        data: {
          appointment: {
            ...appointment,
            faceRegions: [{ key: 'testa', label: 'Testa' }],
            faceRegionsDeferred: false,
          },
        },
      }),
    )

    const created = await createAppointment({ serviceId: 's1', professionalId: 'p1', startsAt: 'x' })

    expect(created.faceRegions).toEqual([{ key: 'testa', label: 'Testa' }])
    expect(created.faceRegionsDeferred).toBe(false)
  })

  it('pagina o histórico com o cursor', async () => {
    const mock = stubFetch(json({ data: { appointments: [appointment], nextCursor: 'abc' } }))

    const page = await fetchAppointments({ scope: 'history', cursor: 'xyz' })

    expect(page).toEqual({
      appointments: [{ ...appointment, faceRegions: [], faceRegionsDeferred: false }],
      nextCursor: 'abc',
    })
    expect(mock.mock.calls[0][0]).toBe('/api/appointments?scope=history&cursor=xyz')
  })

  it('trata a ausência de nextCursor como fim da lista', async () => {
    stubFetch(json({ data: { appointments: [] } }))

    await expect(fetchAppointments({ scope: 'upcoming' })).resolves.toEqual({
      appointments: [],
      nextCursor: null,
    })
  })

  it('cancela pelo id, com POST', async () => {
    const mock = stubFetch(json({ data: { appointment: { ...appointment, status: 'CANCELLED' } } }))

    await cancelAppointment('a1')

    const [path, options] = mock.mock.calls[0]
    expect(path).toBe('/api/appointments/a1/cancel')
    expect(options.method).toBe('POST')
  })
})

const service = {
  id: 's1',
  slug: 'botox',
  name: 'Botox',
  category: 'FACIAL_HARMONIZATION',
  durationMinutes: 60,
  priceCents: null,
}

describe('schedulingApi: procedimentos', () => {
  it.each([
    ['sem preço', { priceCents: null }],
    ['com preço', { priceCents: 85000 }],
  ])('aceita procedimento %s', async (_label, extra) => {
    stubFetch(json({ data: { services: [{ ...service, ...extra }] } }))

    await expect(fetchServices()).resolves.toEqual([{ ...service, ...extra, faceRegions: [] }])
  })

  it('devolve as regiões ligadas, com o preço ou nulo, e [] quando a API não manda a lista', async () => {
    const regions = [
      { key: 'testa', label: 'Testa', priceCents: 60000 },
      { key: 'boca', label: 'Boca e lábios', priceCents: null },
    ]
    stubFetch(json({ data: { services: [{ ...service, faceRegions: regions }, service] } }))

    const [withRegions, without] = await fetchServices()

    expect(withRegions.faceRegions).toEqual(regions)
    expect(without.faceRegions).toEqual([])
  })

  it.each([
    ['região sem chave', { key: '', label: 'Testa', priceCents: null }],
    ['região sem nome', { key: 'testa', label: '', priceCents: null }],
    ['preço de região zero', { key: 'testa', label: 'Testa', priceCents: 0 }],
    ['preço de região fracionado', { key: 'testa', label: 'Testa', priceCents: 10.5 }],
    ['preço de região ausente', { key: 'testa', label: 'Testa' }],
  ])('rejeita procedimento com %s', async (_label, region) => {
    stubFetch(json({ data: { services: [{ ...service, faceRegions: [region] }] } }))

    const error = await captureError(fetchServices())
    expect(error.code).toBe('UNEXPECTED_ERROR')
  })

  it('rejeita procedimento cuja lista de regiões não é uma lista', async () => {
    stubFetch(json({ data: { services: [{ ...service, faceRegions: 'testa' }] } }))

    const error = await captureError(fetchServices())
    expect(error.code).toBe('UNEXPECTED_ERROR')
  })

  it.each([
    ['duração zero', { durationMinutes: 0 }],
    ['duração fracionada', { durationMinutes: 45.5 }],
    ['duração em texto', { durationMinutes: '60' }],
    ['preço fracionado', { priceCents: 10.5 }],
    ['preço em texto', { priceCents: '1000' }],
    ['preço ausente', { priceCents: undefined }],
    ['sem slug', { slug: '' }],
  ])('rejeita procedimento com %s', async (_label, extra) => {
    stubFetch(json({ data: { services: [{ ...service, ...extra }] } }))

    const error = await captureError(fetchServices())
    expect(error.code).toBe('UNEXPECTED_ERROR')
  })
})

describe('schedulingApi: formato da resposta', () => {
  it.each([
    ['HTML no lugar do JSON', () => new Response('<!doctype html>', { status: 200 }), fetchServices],
    ['serviços sem lista', () => json({ data: {} }), fetchServices],
    [
      'serviço sem nome',
      () => json({ data: { services: [{ id: 's1', category: 'X' }] } }),
      fetchServices,
    ],
    [
      'horário sem available',
      () => json({ data: { slots: [{ startsAt: 'x', time: '09:00', professionalId: 'p' }] } }),
      () => fetchAvailability({ date: '2026-11-20', serviceId: 's1' }),
    ],
    [
      'dias sem lista',
      () => json({ data: { days: 'nada' } }),
      () => fetchAvailabilityDays({ from: 'a', to: 'b' }),
    ],
    [
      'agendamento incompleto',
      () => json({ data: { appointment: { id: 'a1' } } }, 201),
      () => createAppointment({ serviceId: 's', professionalId: 'p', startsAt: 'x' }),
    ],
    [
      'histórico com item inválido',
      () => json({ data: { appointments: [{}], nextCursor: null } }),
      () => fetchAppointments({ scope: 'history' }),
    ],
    [
      'agendamento com regiões inválidas',
      () => json({ data: { appointment: { ...appointment, faceRegions: [{ key: 'testa' }] } } }, 201),
      () => createAppointment({ serviceId: 's', professionalId: 'p', startsAt: 'x' }),
    ],
    ['cancelamento sem agendamento', () => json({ data: {} }), () => cancelAppointment('a1')],
    ['nota pendente sem a chave appointment', () => json({ data: {} }), () => fetchPendingRating()],
    [
      'nota pendente sem o procedimento',
      () => json({ data: { appointment: { id: 'a1', startsAt: '2026-11-12T15:00:00.000Z' } } }),
      () => fetchPendingRating(),
    ],
    ['envio da nota sem a nota', () => json({ data: {} }, 201), () => sendRating('a1', 9)],
    [
      'envio da nota com nota que não é número',
      () => json({ data: { rating: { score: '9', createdAt: '2026-11-24T15:00:00.000Z' } } }, 201),
      () => sendRating('a1', 9),
    ],
  ])('%s vira UNEXPECTED_ERROR', async (_nome, makeResponse, call) => {
    stubFetch(makeResponse())

    const error = await captureError(call())

    expect(error).toBeInstanceOf(ApiError)
    expect(error.code).toBe('UNEXPECTED_ERROR')
  })

  it('repassa o 409 de regiões que mudaram', async () => {
    stubFetch(json({ error: { code: 'FACE_REGIONS_CHANGED', message: 'Mudou.' } }, 409))

    const error = await captureError(
      createAppointment({ serviceId: 's', professionalId: 'p', startsAt: 'x', faceRegions: ['testa'] }),
    )

    expect(error.status).toBe(409)
    expect(error.code).toBe('FACE_REGIONS_CHANGED')
  })

  it('repassa o erro da API, como o 409 de horário ocupado', async () => {
    stubFetch(json({ error: { code: 'SLOT_UNAVAILABLE', message: 'Horário ocupado.' } }, 409))

    const error = await captureError(
      createAppointment({ serviceId: 's', professionalId: 'p', startsAt: 'x' }),
    )

    expect(error.status).toBe(409)
    expect(error.code).toBe('SLOT_UNAVAILABLE')
  })
})

describe('schedulingApi: nota do paciente', () => {
  const pending = {
    id: 'a1',
    startsAt: '2026-11-12T15:00:00.000Z',
    service: { name: 'Design de sorriso' },
  }

  it('fetchPendingRating pede a consulta que aguarda nota e devolve só o que a tela usa', async () => {
    const mock = stubFetch(json({ data: { appointment: { ...pending, patient: { phone: 'x' }, priceCents: 1 } } }))

    const result = await fetchPendingRating()

    expect(mock.mock.calls[0][0]).toBe('/api/ratings/pending')
    expect(result).toEqual(pending)
  })

  it('fetchPendingRating devolve null quando não há consulta para avaliar', async () => {
    stubFetch(json({ data: { appointment: null } }))

    expect(await fetchPendingRating()).toBeNull()
  })

  it('sendRating envia só a nota (inteiro de 0 a 10) para a consulta e devolve a resposta', async () => {
    const mock = stubFetch(json({ data: { rating: { score: 0, createdAt: '2026-11-24T15:00:00.000Z' } } }, 201))

    const result = await sendRating('a/1', 0)

    expect(mock.mock.calls[0][0]).toBe('/api/appointments/a%2F1/rating')
    expect(mock.mock.calls[0][1].method).toBe('POST')
    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({ score: 0 })
    expect(result).toEqual({ score: 0, createdAt: '2026-11-24T15:00:00.000Z' })
  })

  it.each([
    [409, 'ALREADY_RATED'],
    [409, 'RATING_NOT_ALLOWED'],
    [404, 'NOT_FOUND'],
  ])('repassa o erro %i %s da API', async (status, code) => {
    stubFetch(json({ error: { code, message: 'x' } }, status))

    const error = await captureError(sendRating('a1', 8))

    expect(error.status).toBe(status)
    expect(error.code).toBe(code)
  })
})

/*
 * Formato que o backend aceita no corpo de POST /api/appointments, copiado de
 * backend/src/modules/appointments/appointments.validator.js (campos de regiões do rosto). Se o
 * validator mudar, este contrato de referência e o corpo montado pelo site precisam mudar juntos.
 */
const backendBody = z
  .object({
    serviceId: z.string(),
    professionalId: z.string(),
    startsAt: z.string(),
    faceRegions: z.array(z.string()).min(1).max(11).optional(),
    faceRegionsDeferred: z.boolean().optional(),
    displayedTotalCents: z.number().int().min(0).nullable().optional(),
  })
  .strict()
  .superRefine((value, ctx) => {
    const issue = (path, message) => ctx.addIssue({ code: 'custom', path: [path], message })
    if (value.faceRegions !== undefined && value.faceRegionsDeferred === true) {
      issue('faceRegionsDeferred', 'os dois')
    }
    if (value.faceRegions !== undefined && value.displayedTotalCents === undefined) {
      issue('displayedTotalCents', 'falta o total')
    }
    if (value.faceRegions === undefined && value.displayedTotalCents !== undefined) {
      issue('displayedTotalCents', 'total sem regiões')
    }
  })

describe('schedulingApi: o corpo do pedido bate com o que o backend aceita', () => {
  const base = { serviceId: 's1', professionalId: 'p1', startsAt: '2026-11-20T12:00:00.000Z' }

  it.each([
    ['sem regiões', {}],
    ['regiões com preço', { faceRegions: ['testa'], displayedTotalCents: 60000 }],
    ['regiões sem nenhum preço', { faceRegions: ['boca'], displayedTotalCents: null }],
    ['regiões sem informar o total', { faceRegions: ['boca'] }],
    ['decidir na consulta', { faceRegionsDeferred: true }],
    ['decidir na consulta com total por engano', { faceRegionsDeferred: true, displayedTotalCents: 5 }],
  ])('%s', async (_label, extra) => {
    const mock = stubFetch(json({ data: { appointment } }, 201))

    await createAppointment({ ...base, ...extra })

    const body = JSON.parse(mock.mock.calls[0][1].body)
    expect(backendBody.safeParse(body).success).toBe(true)
  })
})
