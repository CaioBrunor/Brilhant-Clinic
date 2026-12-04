import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchAudit } from './auditApi.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubFetch(data) {
  const mock = vi.fn(async () => new Response(JSON.stringify({ data }), { status: 200, headers: { 'Content-Type': 'application/json' } }))
  vi.stubGlobal('fetch', mock)
  return mock
}

const event = (overrides = {}) => ({
  id: 'ev1',
  action: 'appointment.confirmed',
  actor: { id: 's2', name: 'Maria Souza', role: 'RECEPTION' },
  entityType: 'appointment',
  entityId: 'a1',
  details: { from: 'REQUESTED', to: 'CONFIRMED' },
  createdAt: '2026-11-24T15:00:00.000Z',
  ...overrides,
})

describe('fetchAudit', () => {
  it('pede o período e devolve os eventos e o cursor', async () => {
    const mock = stubFetch({ events: [event()], nextCursor: 'c2' })

    const result = await fetchAudit({ from: '2026-11-18', to: '2026-11-24' })

    expect(mock.mock.calls[0][0]).toBe('/api/admin/audit?from=2026-11-18&to=2026-11-24')
    expect(result.nextCursor).toBe('c2')
    expect(result.events[0]).toEqual(event())
  })

  it('com cursor, pede a página seguinte', async () => {
    const mock = stubFetch({ events: [], nextCursor: null })

    await fetchAudit({ from: '2026-11-18', to: '2026-11-24', cursor: 'c2' })

    expect(mock.mock.calls[0][0]).toBe('/api/admin/audit?from=2026-11-18&to=2026-11-24&cursor=c2')
  })

  it('aceita evento sem autor (script ou tentativa sem conta) e sem detalhes', async () => {
    stubFetch({ events: [event({ actor: null, details: null })], nextCursor: null })

    const [first] = (await fetchAudit({ from: '2026-11-18', to: '2026-11-24' })).events

    expect(first.actor).toBeNull()
    expect(first.details).toBeNull()
  })

  it('só deixa passar os campos conhecidos do evento e do autor', async () => {
    stubFetch({
      events: [{ ...event(), ip: '10.0.0.1', actor: { id: 's2', name: 'Maria Souza', role: 'RECEPTION', email: 'maria@clinica.test' } }],
      nextCursor: null,
    })

    const [first] = (await fetchAudit({ from: '2026-11-18', to: '2026-11-24' })).events

    expect(Object.keys(first).sort()).toEqual(['action', 'actor', 'createdAt', 'details', 'entityId', 'entityType', 'id'])
    expect(Object.keys(first.actor).sort()).toEqual(['id', 'name', 'role'])
  })

  it('o perfil de quem agiu (proprietária ou recepção) vem junto; perfil que não existe vira nulo', async () => {
    stubFetch({
      events: [
        event({ id: 'a', actor: { id: 's1', name: 'Brunna Emanuelly', role: 'OWNER' } }),
        event({ id: 'b', actor: { id: 's2', name: 'Maria Souza', role: 'ADMIN' } }),
        event({ id: 'c', actor: { id: 's2', name: 'Maria Souza' } }),
      ],
      nextCursor: null,
    })

    const { events } = await fetchAudit({ from: '2026-11-18', to: '2026-11-24' })

    expect(events.map((item) => item.actor.role)).toEqual(['OWNER', null, null])
  })

  it('nos detalhes, só valores simples: objeto aninhado e função não passam', async () => {
    stubFetch({
      events: [event({ details: { count: 3, allDay: true, via: 'PANEL', fields: ['amountCents', 'category'], nested: { x: 1 }, nothing: null } })],
      nextCursor: null,
    })

    const [first] = (await fetchAudit({ from: '2026-11-18', to: '2026-11-24' })).events

    expect(first.details).toEqual({ count: 3, allDay: true, via: 'PANEL', fields: ['amountCents', 'category'] })
  })

  it.each([
    ['sem a lista', {}],
    ['com evento sem ação', { events: [event({ action: '' })], nextCursor: null }],
    ['com evento sem data', { events: [event({ createdAt: undefined })], nextCursor: null }],
    ['com detalhes que não são objeto', { events: [event({ details: 'texto' })], nextCursor: null }],
    ['com autor sem nome', { events: [event({ actor: { id: 's2' } })], nextCursor: null }],
  ])('recusa uma resposta %s', async (_label, data) => {
    stubFetch(data)

    await expect(fetchAudit({ from: '2026-11-18', to: '2026-11-24' })).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})
