import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createAppointment,
  createBlock,
  deleteBlock,
  fetchAppointment,
  fetchAppointments,
  fetchBlocks,
  fetchPending,
  fetchPendingCount,
  fetchProfessionals,
  fetchServices,
  runAppointmentAction,
} from './appointmentsApi.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

function raw(overrides = {}) {
  return {
    id: 'a1',
    status: 'REQUESTED',
    source: 'SITE',
    startsAt: '2026-11-24T12:00:00.000Z',
    endsAt: '2026-11-24T13:00:00.000Z',
    service: { id: 's1', name: 'Botox' },
    professional: { id: 'p1', name: 'Brunna Emanuelly' },
    patient: { type: 'ACCOUNT', name: 'Maria Silva', phone: '+5583988081231' },
    createdAt: '2026-11-23T21:40:00.000Z',
    createdBy: null,
    allowedActions: ['confirm', 'decline'],
    ...overrides,
  }
}

function stubFetch(data, status = 200) {
  const mock = vi.fn(async () =>
    status === 204
      ? new Response(null, { status })
      : new Response(JSON.stringify({ data }), { status, headers: { 'Content-Type': 'application/json' } }),
  )
  vi.stubGlobal('fetch', mock)
  return mock
}

const lastCall = (mock) => {
  const [url, options] = mock.mock.calls.at(-1)
  return { url, method: options.method, body: options.body ? JSON.parse(options.body) : null }
}

describe('fetchAppointments', () => {
  it('pede o intervalo e devolve só os campos conhecidos de cada consulta', async () => {
    const mock = stubFetch({
      timeZone: 'America/Fortaleza',
      // Um campo a mais (aqui, de dinheiro) nunca passa: o mapeador é uma lista do que entra.
      appointments: [raw({ amountCents: 987654, priceCents: 1000 })],
    })

    const appointments = await fetchAppointments({ from: '2026-11-23', to: '2026-11-29' })

    expect(lastCall(mock).url).toBe('/api/admin/appointments?from=2026-11-23&to=2026-11-29')
    expect(appointments).toHaveLength(1)
    expect(Object.keys(appointments[0]).sort()).toEqual([
      'allowedActions',
      'createdAt',
      'createdBy',
      'endsAt',
      'faceRegions',
      'faceRegionsDeferred',
      'id',
      'patient',
      'professional',
      'service',
      'source',
      'startsAt',
      'status',
    ])
    expect(JSON.stringify(appointments)).not.toMatch(/987654|amountCents|priceCents/)
  })

  it('só deixa passar ações conhecidas em allowedActions', async () => {
    stubFetch({ appointments: [raw({ allowedActions: ['confirm', 'reportIncome', 'apagarTudo'] })] })

    const [appointment] = await fetchAppointments({ from: '2026-11-23', to: '2026-11-29' })

    expect(appointment.allowedActions).toEqual(['confirm', 'reportIncome'])
  })

  it.each([
    ['sem a lista', {}],
    ['sem o paciente', { appointments: [raw({ patient: null })] }],
    ['sem o horário', { appointments: [raw({ startsAt: undefined })] }],
    ['com origem desconhecida', { appointments: [raw({ source: 'OUTRA' })] }],
    ['com ações que não são lista', { appointments: [raw({ allowedActions: 'confirm' })] }],
  ])('recusa uma resposta %s', async (_label, data) => {
    stubFetch(data)

    await expect(fetchAppointments({ from: '2026-11-23', to: '2026-11-29' })).rejects.toMatchObject({
      code: 'UNEXPECTED_ERROR',
    })
  })
})

describe('fetchAppointment', () => {
  it('busca uma consulta pelo id', async () => {
    const mock = stubFetch({ appointment: raw() })

    expect((await fetchAppointment('a1')).id).toBe('a1')
    expect(lastCall(mock).url).toBe('/api/admin/appointments/a1')
  })
})

describe('fetchPending e contador', () => {
  it('devolve os três grupos e o cursor da próxima página', async () => {
    const mock = stubFetch({
      requested: [raw()],
      pendingApproval: [raw({ id: 'a2', status: 'PENDING_APPROVAL' })],
      awaitingOutcome: [],
      nextCursor: 'abc',
    })

    const pending = await fetchPending({ cursor: 'xyz' })

    expect(lastCall(mock).url).toBe('/api/admin/appointments/pending?cursor=xyz')
    expect(pending.requested.map(({ id }) => id)).toEqual(['a1'])
    expect(pending.pendingApproval.map(({ id }) => id)).toEqual(['a2'])
    expect(pending.awaitingOutcome).toEqual([])
    expect(pending.nextCursor).toBe('abc')
  })

  it('sem cursor, não manda a query', async () => {
    const mock = stubFetch({ requested: [], pendingApproval: [], awaitingOutcome: [], nextCursor: null })

    await fetchPending()

    expect(lastCall(mock).url).toBe('/api/admin/appointments/pending')
  })

  it('fetchPendingCount lê os três números', async () => {
    const mock = stubFetch({ requested: 3, pendingApproval: 1, awaitingOutcome: 2 })

    expect(await fetchPendingCount()).toEqual({ requested: 3, pendingApproval: 1, awaitingOutcome: 2 })
    expect(lastCall(mock).url).toBe('/api/admin/appointments/pending-count')
  })

  it('fetchPendingCount recusa números que não são números', async () => {
    stubFetch({ requested: '3', pendingApproval: 1, awaitingOutcome: 2 })

    await expect(fetchPendingCount()).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('runAppointmentAction', () => {
  it.each([
    ['confirm', 'confirm'],
    ['decline', 'decline'],
    ['approve', 'approve'],
    ['reject', 'reject'],
    ['withdraw', 'withdraw'],
    ['cancel', 'cancel'],
    ['complete', 'complete'],
    ['noShow', 'no-show'],
    ['reopen', 'reopen'],
  ])('%s faz POST em /appointments/:id/%s, sem corpo de valor', async (action, segment) => {
    const mock = stubFetch({ appointment: raw({ status: 'CONFIRMED' }) })

    const appointment = await runAppointmentAction(action, 'a1')

    expect(lastCall(mock)).toEqual({
      url: `/api/admin/appointments/a1/${segment}`,
      method: 'POST',
      body: {},
    })
    expect(appointment.status).toBe('CONFIRMED')
  })

  describe('stockAlerts de "complete" (os produtos que acabaram com a consulta)', () => {
    const alert = { itemId: 'i1', name: 'Ácido hialurônico', unit: 'frasco', quantity: 0, shortfall: 1 }

    it('anexa os alertas à consulta devolvida', async () => {
      stubFetch({ appointment: raw({ status: 'COMPLETED' }), stockAlerts: [{ ...alert, priceCents: 987654 }] })

      const appointment = await runAppointmentAction('complete', 'a1')

      expect(appointment.stockAlerts).toEqual([alert])
      expect(appointment.status).toBe('COMPLETED')
    })

    it.each([
      ['lista vazia', { stockAlerts: [] }],
      ['sem a chave', {}],
    ])('%s: a consulta vem sem a chave (nada mudou)', async (_label, extra) => {
      stubFetch({ appointment: raw({ status: 'COMPLETED' }), ...extra })

      expect(await runAppointmentAction('complete', 'a1')).not.toHaveProperty('stockAlerts')
    })
  })

  it.each(['formatar', 'reportIncome'])('recusa a ação "%s" (não existe ou não é uma chamada de estado), sem chamar a API', async (action) => {
    const mock = stubFetch({})

    await expect(runAppointmentAction(action, 'a1')).rejects.toThrow()
    expect(mock).not.toHaveBeenCalled()
  })
})

describe('createAppointment', () => {
  it('envia os dados da consulta por fora e devolve a consulta criada', async () => {
    const mock = stubFetch({ appointment: raw({ status: 'PENDING_APPROVAL', source: 'OFFSITE' }) }, 201)
    const body = {
      serviceId: 's1',
      professionalId: 'p1',
      date: '2026-11-25',
      time: '09:00',
      guestName: 'Maria',
      guestPhone: '(83) 98808-1231',
    }

    const appointment = await createAppointment(body)

    expect(lastCall(mock)).toEqual({ url: '/api/admin/appointments', method: 'POST', body })
    expect(appointment.source).toBe('OFFSITE')
  })
})

describe('catálogo', () => {
  it('fetchServices devolve procedimentos sem preço, mesmo que a API mande', async () => {
    stubFetch({
      services: [
        { id: 's1', name: 'Botox', category: 'FACIAL_HARMONIZATION', durationMinutes: 60, active: true, priceCents: 5000 },
      ],
    })

    const services = await fetchServices()

    expect(services).toEqual([
      { id: 's1', name: 'Botox', category: 'FACIAL_HARMONIZATION', durationMinutes: 60, active: true, faceRegions: [] },
    ])
  })

  it('as regiões do rosto passam só com chave e nome: o preço copiado no pedido nunca entra', async () => {
    const regions = [
      { key: 'testa', label: 'Testa', priceCents: 987655 },
      { key: 'nariz', label: 'Nariz', price: 'R$ 987.655,00' },
    ]
    stubFetch({
      services: [{ id: 's1', name: 'Botox', category: 'FACIAL_HARMONIZATION', durationMinutes: 60, active: true, faceRegions: regions }],
    })
    const [service] = await fetchServices()
    stubFetch({ appointments: [raw({ faceRegions: regions, faceRegionsDeferred: false })] })
    const [appointment] = await fetchAppointments({ from: '2026-11-23', to: '2026-11-29' })

    expect(service.faceRegions).toEqual([
      { key: 'testa', label: 'Testa' },
      { key: 'nariz', label: 'Nariz' },
    ])
    expect(appointment.faceRegions).toEqual(service.faceRegions)
    expect(JSON.stringify([service, appointment])).not.toMatch(/987655|price/i)
  })

  it('"Prefiro decidir na consulta" chega como faceRegionsDeferred', async () => {
    stubFetch({ appointments: [raw({ faceRegionsDeferred: true })] })

    expect((await fetchAppointments({ from: '2026-11-23', to: '2026-11-29' }))[0].faceRegionsDeferred).toBe(true)
  })

  it('fetchProfessionals devolve id e nome', async () => {
    stubFetch({ professionals: [{ id: 'p1', name: 'Brunna Emanuelly', extra: 1 }] })

    expect(await fetchProfessionals()).toEqual([{ id: 'p1', name: 'Brunna Emanuelly' }])
  })
})

describe('bloqueios', () => {
  const block = {
    id: 'k1',
    professionalId: 'p1',
    startsAt: '2026-11-24T15:00:00.000Z',
    endsAt: '2026-11-24T17:00:00.000Z',
    allDay: false,
    reason: 'Almoço',
    createdAt: '2026-11-20T12:00:00.000Z',
  }

  it('fetchBlocks pede o intervalo', async () => {
    const mock = stubFetch({ blocks: [block] })

    const blocks = await fetchBlocks({ from: '2026-11-24', to: '2026-12-01' })

    expect(lastCall(mock).url).toBe('/api/admin/blocks?from=2026-11-24&to=2026-12-01')
    expect(blocks[0]).toMatchObject({ id: 'k1', allDay: false, reason: 'Almoço' })
  })

  it('createBlock devolve o bloqueio e as consultas que ele atinge (conflicts)', async () => {
    const mock = stubFetch({ block, conflicts: [raw({ status: 'CONFIRMED' })] }, 201)

    const result = await createBlock({ professionalId: 'p1', fromDate: '2026-11-24', toDate: '2026-11-24', startTime: '12:00', endTime: '14:00' })

    expect(lastCall(mock).method).toBe('POST')
    expect(lastCall(mock).url).toBe('/api/admin/blocks')
    expect(result.block.id).toBe('k1')
    expect(result.conflicts).toHaveLength(1)
  })

  it('deleteBlock faz DELETE e aceita 204', async () => {
    const mock = stubFetch(null, 204)

    await deleteBlock('k1')

    expect(lastCall(mock)).toMatchObject({ url: '/api/admin/blocks/k1', method: 'DELETE' })
  })

  it('recusa um bloqueio sem horário', async () => {
    stubFetch({ blocks: [{ ...block, startsAt: undefined }] })

    await expect(fetchBlocks({ from: '2026-11-24', to: '2026-12-01' })).rejects.toMatchObject({
      code: 'UNEXPECTED_ERROR',
    })
  })
})
