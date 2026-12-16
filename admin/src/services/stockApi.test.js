import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  correctItem,
  createItem,
  fetchItems,
  fetchMovements,
  readStockAlerts,
  removeItem,
  restockItem,
  updateItem,
} from './stockApi.js'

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

const lastCall = (mock) => {
  const [url, options] = mock.mock.calls.at(-1)
  return { url, method: options.method ?? 'GET', body: options.body ? JSON.parse(options.body) : null }
}

const item = (overrides = {}) => ({
  id: 'i1',
  name: 'Ácido hialurônico',
  unit: 'frasco',
  quantity: 49,
  quantityKnown: true,
  active: true,
  hasMovements: true,
  status: 'IN_STOCK',
  usage: [{ serviceId: 's1', serviceName: 'Preenchimento labial', perAppointment: 1 }],
  unitPriceCents: 12000,
  ...overrides,
})

describe('fetchItems', () => {
  it('pede os produtos ativos por padrão e os removidos só com includeInactive', async () => {
    const mock = stubFetch({ items: [] })

    await fetchItems({})
    expect(lastCall(mock).url).toBe('/api/admin/stock/items')

    await fetchItems({ includeInactive: true })
    expect(lastCall(mock).url).toBe('/api/admin/stock/items?includeInactive=true')
  })

  it('devolve o produto com quantidade, unidade, estado, usos e valor', async () => {
    stubFetch({ items: [item()] })

    const [first] = await fetchItems({})

    expect(first).toEqual(item())
  })

  it('o valor só vem se a resposta o trouxer (a chave não existe para a recepção): fica sem a chave', async () => {
    const { unitPriceCents: _price, ...withoutPrice } = item()
    stubFetch({ items: [withoutPrice] })

    const [first] = await fetchItems({})

    expect(first).not.toHaveProperty('unitPriceCents')
  })

  it('valor nulo (sem valor informado) é aceito', async () => {
    stubFetch({ items: [item({ unitPriceCents: null })] })

    expect((await fetchItems({}))[0].unitPriceCents).toBeNull()
  })

  it('só deixa passar os campos conhecidos', async () => {
    stubFetch({ items: [{ ...item(), priceCents: 987654, lastEvent: { id: 'e' }, internal: 'x' }] })

    const [first] = await fetchItems({})

    expect(Object.keys(first).sort()).toEqual(
      ['active', 'hasMovements', 'id', 'name', 'quantity', 'quantityKnown', 'status', 'unit', 'unitPriceCents', 'usage'].sort(),
    )
  })

  it('produto a conferir (CHECK) é aceito', async () => {
    stubFetch({ items: [item({ status: 'CHECK', quantityKnown: false, quantity: 0 })] })

    expect((await fetchItems({}))[0]).toMatchObject({ status: 'CHECK', quantityKnown: false })
  })

  it.each([
    ['sem quantidade', { quantity: undefined }],
    ['quantidade com vírgula flutuante', { quantity: 1.5 }],
    ['quantidade negativa', { quantity: -1 }],
    ['estado desconhecido', { status: 'NO_RECORD' }],
    ['unidade fora da lista', { unit: 'metro' }],
    ['usos que não é lista', { usage: 'x' }],
    ['uso sem quantidade por atendimento', { usage: [{ serviceId: 's1', serviceName: 'A' }] }],
    ['valor que não é inteiro', { unitPriceCents: '120' }],
  ])('resposta fora do contrato (%s) vira erro inesperado', async (_label, overrides) => {
    stubFetch({ items: [item(overrides)] })

    await expect(fetchItems({})).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })

  it('lista que não é lista é erro inesperado', async () => {
    stubFetch({ items: 'x' })

    await expect(fetchItems({})).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('createItem, updateItem e removeItem', () => {
  it('createItem envia o corpo que a tela montou e devolve o produto', async () => {
    const mock = stubFetch({ item: item() }, 201)
    const body = { name: 'Ácido', unit: 'frasco', quantity: 50, usage: [] }

    const created = await createItem(body)

    expect(lastCall(mock)).toEqual({ url: '/api/admin/stock/items', method: 'POST', body })
    expect(created.id).toBe('i1')
  })

  it('updateItem manda só o que mudou, por PATCH (ou restaura com active)', async () => {
    const mock = stubFetch({ item: item() })

    await updateItem('i1', { unitPriceCents: null })
    expect(lastCall(mock)).toEqual({ url: '/api/admin/stock/items/i1', method: 'PATCH', body: { unitPriceCents: null } })

    await updateItem('i1', { active: true })
    expect(lastCall(mock).body).toEqual({ active: true })
  })

  it('removeItem: produto sem movimento foi apagado, a resposta traz só o id', async () => {
    const mock = stubFetch({ outcome: 'DELETED', id: 'i1' })

    expect(await removeItem('i1')).toEqual({ outcome: 'DELETED', id: 'i1' })
    expect(lastCall(mock)).toMatchObject({ method: 'DELETE', url: '/api/admin/stock/items/i1' })
  })

  it('removeItem: produto com movimento foi guardado, a resposta traz o produto como ficou', async () => {
    stubFetch({ outcome: 'ARCHIVED', item: item({ active: false }) })

    const result = await removeItem('i1')

    expect(result.outcome).toBe('ARCHIVED')
    expect(result.item.active).toBe(false)
  })

  it('removeItem: resposta sem o resultado é inesperada', async () => {
    stubFetch({})

    await expect(removeItem('i1')).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })

  it('o id vai codificado na rota', async () => {
    const mock = stubFetch({ outcome: 'DELETED', id: 'a/b' })

    await removeItem('a/b')

    expect(lastCall(mock).url).toBe('/api/admin/stock/items/a%2Fb')
  })
})

describe('repor e corrigir', () => {
  it('restockItem manda a quantidade que chegou (e o novo valor, se for o caso) e devolve o produto', async () => {
    const mock = stubFetch({ item: item({ quantity: 99 }) }, 201)

    const result = await restockItem('i1', { quantity: 50, unitPriceCents: 13000 })

    expect(lastCall(mock)).toEqual({
      url: '/api/admin/stock/items/i1/restocks',
      method: 'POST',
      body: { quantity: 50, unitPriceCents: 13000 },
    })
    expect(result.quantity).toBe(99)
  })

  it('restockItem sem valor novo (recepção): a chave não vai', async () => {
    const mock = stubFetch({ item: item() }, 201)

    await restockItem('i1', { quantity: 5 })

    expect(lastCall(mock).body).toEqual({ quantity: 5 })
  })

  it('correctItem manda a quantidade certa, a que a pessoa viu e o motivo', async () => {
    const mock = stubFetch({ item: item({ quantity: 47 }) }, 201)

    const result = await correctItem('i1', { quantity: 47, expectedQuantity: 49, reason: 'COUNT' })

    expect(lastCall(mock)).toEqual({
      url: '/api/admin/stock/items/i1/corrections',
      method: 'POST',
      body: { quantity: 47, expectedQuantity: 49, reason: 'COUNT' },
    })
    expect(result.quantity).toBe(47)
  })

  it('o 409 de quantidade que mudou chega como erro da API, com o código', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify({ error: { code: 'STOCK_QUANTITY_CHANGED', message: 'x' } }), { status: 409, headers: { 'Content-Type': 'application/json' } })),
    )

    await expect(correctItem('i1', { quantity: 1, expectedQuantity: 2, reason: 'COUNT' })).rejects.toMatchObject({
      status: 409,
      code: 'STOCK_QUANTITY_CHANGED',
    })
  })

  it('as rotas antigas (events) não existem mais no módulo', async () => {
    const module = await import('./stockApi.js')

    expect(module).not.toHaveProperty('recordEvent')
    expect(module).not.toHaveProperty('undoEvent')
  })
})

describe('fetchMovements', () => {
  const movement = (overrides = {}) => ({
    id: 'm1',
    kind: 'CONSUMPTION',
    delta: -1,
    balanceAfter: 98,
    shortfall: null,
    occurredAt: '2026-12-12T13:00:00.000Z',
    serviceName: 'Preenchimento labial',
    reason: null,
    ...overrides,
  })

  it('devolve os movimentos, só com os campos conhecidos: nunca paciente, consulta ou valor', async () => {
    const mock = stubFetch({
      movements: [
        { ...movement(), patientName: 'Maria Silva', appointmentId: 'a1', phone: '+5583', priceCents: 987654 },
        movement({ id: 'm2', kind: 'CORRECTION', delta: -2, balanceAfter: 96, serviceName: null, reason: 'COUNT' }),
      ],
    })

    const result = await fetchMovements('i1')

    expect(lastCall(mock).url).toBe('/api/admin/stock/items/i1/movements')
    expect(result).toHaveLength(2)
    expect(JSON.stringify(result)).not.toMatch(/Maria|a1|5583|987654/)
    expect(result[1]).toMatchObject({ kind: 'CORRECTION', reason: 'COUNT' })
  })

  it.each([
    ['tipo desconhecido', { kind: 'ACABOU' }],
    ['variação com vírgula', { delta: 1.5 }],
    ['saldo que não é número', { balanceAfter: 'x' }],
    ['motivo desconhecido', { reason: 'OUTRA' }],
  ])('movimento fora do contrato (%s) vira erro inesperado', async (_label, overrides) => {
    stubFetch({ movements: [movement(overrides)] })

    await expect(fetchMovements('i1')).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('readStockAlerts', () => {
  const alert = { itemId: 'i1', name: 'Ácido hialurônico', unit: 'frasco', quantity: 0, shortfall: 1 }

  it('lê os produtos que acabaram, só com os campos conhecidos', () => {
    expect(readStockAlerts([{ ...alert, priceCents: 987654, patientName: 'Maria' }])).toEqual([alert])
  })

  it('a chave ausente ou que não é lista vira lista vazia (nada acabou, ou só se corrigiu o valor)', () => {
    expect(readStockAlerts(undefined)).toEqual([])
    expect(readStockAlerts('x')).toEqual([])
    expect(readStockAlerts([])).toEqual([])
  })

  it('uma linha fora do formato é descartada, sem derrubar as boas', () => {
    expect(readStockAlerts([{ ...alert, unit: 'metro' }, alert, { itemId: 'i2' }, null])).toEqual([alert])
  })
})

