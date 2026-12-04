import { afterEach, describe, expect, it, vi } from 'vitest'
import { createItem, fetchItems, recordEvent, undoEvent, updateItem } from './stockApi.js'

afterEach(() => {
  vi.unstubAllGlobals()
})

function stubFetch(data, status = 200) {
  const mock = vi.fn(async () =>
    status === 204
      ? new Response(null, { status })
      : new Response(JSON.stringify({ data }), { status, headers: { 'Content-Type': 'application/json' } }),
  )
  vi.stubGlobal('fetch', mock)
  return mock
}

const item = (overrides = {}) => ({
  id: 'i1',
  name: 'Toxina botulínica',
  active: true,
  status: 'OUT',
  lastEvent: { id: 'e1', kind: 'RAN_OUT', occurredAt: '2026-11-12T15:00:00.000Z' },
  ...overrides,
})

describe('fetchItems', () => {
  it('pede os itens ativos por padrão', async () => {
    const mock = stubFetch({ items: [item()] })

    const items = await fetchItems({})

    expect(mock.mock.calls[0][0]).toBe('/api/admin/stock/items')
    expect(items).toEqual([item()])
  })

  it('com os desativados, pede includeInactive', async () => {
    const mock = stubFetch({ items: [] })

    await fetchItems({ includeInactive: true })

    expect(mock.mock.calls[0][0]).toBe('/api/admin/stock/items?includeInactive=true')
  })

  it('só deixa passar os campos conhecidos (nada de valor, mesmo que a resposta traga)', async () => {
    stubFetch({ items: [{ ...item(), priceCents: 987654, quantity: 3, lastEvent: { ...item().lastEvent, amountCents: 987654 } }] })

    const [first] = await fetchItems({})

    expect(Object.keys(first).sort()).toEqual(['active', 'id', 'lastEvent', 'name', 'status'])
    expect(Object.keys(first.lastEvent).sort()).toEqual(['id', 'kind', 'occurredAt'])
    expect(JSON.stringify(first)).not.toMatch(/987654/)
  })

  it('aceita item sem registro (lastEvent nulo)', async () => {
    stubFetch({ items: [item({ status: 'NO_RECORD', lastEvent: null })] })

    expect((await fetchItems({}))[0].lastEvent).toBeNull()
  })

  it.each([
    ['sem a lista', {}],
    ['com situação desconhecida', { items: [item({ status: 'LOW' })] }],
    ['com tipo de registro desconhecido', { items: [item({ lastEvent: { id: 'e1', kind: 'BOUGHT', occurredAt: '2026-11-12T15:00:00.000Z' } })] }],
    ['com nome vazio', { items: [item({ name: '' })] }],
  ])('recusa uma resposta %s', async (_label, data) => {
    stubFetch(data)

    await expect(fetchItems({})).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('createItem, updateItem, recordEvent e undoEvent', () => {
  it('createItem envia só o nome e devolve o item', async () => {
    const mock = stubFetch({ item: item({ status: 'NO_RECORD', lastEvent: null }) }, 201)

    const created = await createItem({ name: 'Toxina botulínica' })

    expect(mock.mock.calls[0][0]).toBe('/api/admin/stock/items')
    expect(mock.mock.calls[0][1].method).toBe('POST')
    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({ name: 'Toxina botulínica' })
    expect(created.status).toBe('NO_RECORD')
  })

  it('updateItem envia só o que mudou', async () => {
    const mock = stubFetch({ item: item({ active: false }) })

    await updateItem('i1', { active: false })

    expect(mock.mock.calls[0][0]).toBe('/api/admin/stock/items/i1')
    expect(mock.mock.calls[0][1].method).toBe('PATCH')
    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({ active: false })
  })

  it.each([['RAN_OUT'], ['RESTOCKED']])('recordEvent envia o tipo %s', async (kind) => {
    const mock = stubFetch({ item: item() }, 201)

    await recordEvent('i1', kind)

    expect(mock.mock.calls[0][0]).toBe('/api/admin/stock/items/i1/events')
    expect(JSON.parse(mock.mock.calls[0][1].body)).toEqual({ kind })
  })

  it('undoEvent apaga o registro e devolve o item como ficou', async () => {
    const mock = stubFetch({ item: item({ status: 'NO_RECORD', lastEvent: null }) })

    const result = await undoEvent('e1')

    expect(mock.mock.calls[0][0]).toBe('/api/admin/stock/events/e1')
    expect(mock.mock.calls[0][1].method).toBe('DELETE')
    expect(result.lastEvent).toBeNull()
  })

  it('o id vai codificado na rota', async () => {
    const mock = stubFetch({ item: item() })

    await updateItem('a/b', { name: 'X' })

    expect(mock.mock.calls[0][0]).toBe('/api/admin/stock/items/a%2Fb')
  })
})
