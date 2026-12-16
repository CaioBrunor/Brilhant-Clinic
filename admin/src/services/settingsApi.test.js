import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchServiceSettings, fetchWorkingHours, saveWorkingHours, updateService } from './settingsApi.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubFetch(data) {
  const mock = vi.fn(async () => new Response(JSON.stringify({ data }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
  vi.stubGlobal('fetch', mock)
  return mock
}

const service = (overrides = {}) => ({
  id: 'sv1',
  name: 'Botox',
  category: 'FACIAL_HARMONIZATION',
  durationMinutes: 60,
  priceCents: 45000,
  active: true,
  ...overrides,
})

const appointment = (overrides = {}) => ({
  id: 'a1',
  status: 'CONFIRMED',
  source: 'SITE',
  startsAt: '2026-11-30T12:00:00.000Z',
  endsAt: '2026-11-30T13:00:00.000Z',
  service: { id: 'sv1', name: 'Botox' },
  professional: { id: 'p1', name: 'Brunna Emanuelly' },
  patient: { type: 'ACCOUNT', name: 'Maria Silva', phone: '+5583988081231' },
  allowedActions: [],
  ...overrides,
})

describe('fetchServiceSettings', () => {
  it('devolve os procedimentos com duração, preço e ativo, só com os campos conhecidos', async () => {
    const mock = stubFetch({ services: [{ ...service(), slug: 'botox', internalNote: 'x' }] })

    const [first] = await fetchServiceSettings()

    expect(mock.mock.calls[0][0]).toBe('/api/admin/settings/services')
    expect(first).toEqual({ ...service(), faceRegions: [] })
  })

  it('lê as regiões do rosto (ligada e preço), sem campo desconhecido', async () => {
    stubFetch({
      services: [
        service({
          priceCents: null,
          faceRegions: [
            { key: 'testa', label: 'Testa', enabled: true, priceCents: 90000, extra: 'x' },
            { key: 'nariz', label: 'Nariz', enabled: false, priceCents: null },
          ],
        }),
      ],
    })

    expect((await fetchServiceSettings())[0].faceRegions).toEqual([
      { key: 'testa', enabled: true, priceCents: 90000 },
      { key: 'nariz', enabled: false, priceCents: null },
    ])
  })

  it('aceita preço nulo (a confirmar com a clínica)', async () => {
    stubFetch({ services: [service({ priceCents: null })] })

    expect((await fetchServiceSettings())[0].priceCents).toBeNull()
  })

  it.each([
    ['sem a lista', {}],
    ['com duração que não é número', { services: [service({ durationMinutes: '60' })] }],
    ['com preço em texto', { services: [service({ priceCents: '450,00' })] }],
    ['com ativo que não é verdadeiro ou falso', { services: [service({ active: 'sim' })] }],
    ['sem nome', { services: [service({ name: '' })] }],
  ])('recusa uma resposta %s', async (_label, data) => {
    stubFetch(data)

    await expect(fetchServiceSettings()).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('updateService', () => {
  it('envia só o que mudou e devolve o procedimento', async () => {
    const mock = stubFetch({ service: service({ priceCents: null }) })

    const result = await updateService('sv1', { priceCents: null })

    expect(mock.mock.calls[0][0]).toBe('/api/admin/settings/services/sv1')
    expect(mock.mock.calls[0][1].method).toBe('PATCH')
    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({ priceCents: null })
    expect(result.priceCents).toBeNull()
  })

  it('o id vai codificado na rota', async () => {
    const mock = stubFetch({ service: service() })

    await updateService('a/b', { active: false })

    expect(mock.mock.calls[0][0]).toBe('/api/admin/settings/services/a%2Fb')
  })
})

describe('fetchWorkingHours', () => {
  it('pede o horário da profissional e devolve os períodos', async () => {
    const mock = stubFetch({ periods: [{ weekday: 1, start: '09:00', end: '12:00', extra: 1 }] })

    const periods = await fetchWorkingHours('p1')

    expect(mock.mock.calls[0][0]).toBe('/api/admin/settings/working-hours?professionalId=p1')
    expect(periods).toEqual([{ weekday: 1, start: '09:00', end: '12:00' }])
  })

  it.each([
    ['sem a lista', {}],
    ['com dia fora da semana', { periods: [{ weekday: 7, start: '09:00', end: '12:00' }] }],
    ['com horário fora do formato', { periods: [{ weekday: 1, start: '9h', end: '12:00' }] }],
  ])('recusa uma resposta %s', async (_label, data) => {
    stubFetch(data)

    await expect(fetchWorkingHours('p1')).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('saveWorkingHours', () => {
  it('troca a semana inteira e devolve os períodos e as consultas que ficaram fora do horário', async () => {
    const mock = stubFetch({ periods: [{ weekday: 1, start: '09:00', end: '12:00' }], appointmentsOutsideHours: [appointment()] })

    const result = await saveWorkingHours('p1', [{ weekday: 1, start: '09:00', end: '12:00' }])

    expect(mock.mock.calls[0][0]).toBe('/api/admin/settings/working-hours')
    expect(mock.mock.calls[0][1].method).toBe('PUT')
    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({ professionalId: 'p1', periods: [{ weekday: 1, start: '09:00', end: '12:00' }] })
    expect(result.periods).toHaveLength(1)
    expect(result.appointmentsOutsideHours).toHaveLength(1)
    expect(result.appointmentsOutsideHours[0].patient.name).toBe('Maria Silva')
  })

  it('sem consultas fora do horário, a lista vem vazia', async () => {
    stubFetch({ periods: [], appointmentsOutsideHours: [] })

    expect((await saveWorkingHours('p1', [])).appointmentsOutsideHours).toEqual([])
  })

  it('recusa uma resposta sem a lista de consultas fora do horário', async () => {
    stubFetch({ periods: [] })

    await expect(saveWorkingHours('p1', [])).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})
