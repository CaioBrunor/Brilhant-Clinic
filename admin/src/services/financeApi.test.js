import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createEntry,
  deleteEntry,
  fetchCategories,
  fetchEntries,
  fetchIncome,
  fetchMissingIncome,
  saveIncome,
  updateEntry,
} from './financeApi.js'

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
  return { url, method: options.method, body: options.body ? JSON.parse(options.body) : null }
}

const entry = (overrides = {}) => ({
  id: 'e1',
  kind: 'EXPENSE',
  amountCents: 8000,
  occurredOn: '2026-11-20',
  category: 'Material',
  description: 'Luvas',
  marketing: false,
  appointment: null,
  createdAt: '2026-11-20T12:00:00.000Z',
  updatedAt: '2026-11-20T12:00:00.000Z',
  ...overrides,
})

const appointment = {
  id: 'a1',
  status: 'COMPLETED',
  source: 'SITE',
  startsAt: '2026-11-20T12:00:00.000Z',
  endsAt: '2026-11-20T13:00:00.000Z',
  service: { id: 's1', name: 'Botox' },
  professional: { id: 'p1', name: 'Brunna Emanuelly' },
  patient: { type: 'ACCOUNT', name: 'Maria Silva', phone: '+5583988081231' },
  createdAt: null,
  createdBy: null,
  allowedActions: ['reportIncome'],
}

describe('fetchEntries', () => {
  it('pede o mês (e o tipo, e a página) e devolve os lançamentos com o cursor', async () => {
    const mock = stubFetch({ entries: [entry()], nextCursor: 'c2' })

    const result = await fetchEntries({ month: '2026-11', kind: 'EXPENSE', cursor: 'c1' })

    expect(lastCall(mock).url).toBe('/api/admin/finance/entries?month=2026-11&kind=EXPENSE&cursor=c1')
    expect(result.nextCursor).toBe('c2')
    expect(result.entries[0]).toMatchObject({ id: 'e1', kind: 'EXPENSE', amountCents: 8000, category: 'Material', marketing: false })
  })

  it('sem tipo nem cursor, pede só o mês', async () => {
    const mock = stubFetch({ entries: [], nextCursor: null })

    await fetchEntries({ month: '2026-11' })

    expect(lastCall(mock).url).toBe('/api/admin/finance/entries?month=2026-11')
  })

  it('o ganho de consulta traz a consulta ligada (id, data, procedimento e paciente)', async () => {
    stubFetch({
      entries: [entry({ kind: 'INCOME', category: null, appointment: { id: 'a1', startsAt: '2026-11-20T12:00:00.000Z', serviceName: 'Botox', patientName: 'Maria Silva' } })],
      nextCursor: null,
    })

    const { entries } = await fetchEntries({ month: '2026-11' })

    expect(entries[0].appointment).toEqual({ id: 'a1', startsAt: '2026-11-20T12:00:00.000Z', serviceName: 'Botox', patientName: 'Maria Silva' })
  })

  it('só deixa passar os campos conhecidos', async () => {
    stubFetch({ entries: [{ ...entry(), internalNote: 'segredo' }], nextCursor: null })

    const { entries } = await fetchEntries({ month: '2026-11' })

    expect(JSON.stringify(entries)).not.toContain('segredo')
  })

  it.each([
    ['valor que não é inteiro', { amountCents: 80.5 }],
    ['valor em texto', { amountCents: '8000' }],
    ['tipo desconhecido', { kind: 'REFUND' }],
    ['sem data', { occurredOn: undefined }],
  ])('recusa lançamento com %s', async (_label, overrides) => {
    stubFetch({ entries: [entry(overrides)], nextCursor: null })

    await expect(fetchEntries({ month: '2026-11' })).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })

  it('recusa uma resposta sem a lista', async () => {
    stubFetch({})

    await expect(fetchEntries({ month: '2026-11' })).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })
})

describe('fetchCategories', () => {
  it('devolve os textos já usados, para as sugestões', async () => {
    const mock = stubFetch({ categories: ['Material', 'Aluguel'] })

    expect(await fetchCategories()).toEqual(['Material', 'Aluguel'])
    expect(lastCall(mock).url).toBe('/api/admin/finance/categories')
  })
})

describe('lançamentos manuais', () => {
  it('createEntry envia o corpo do contrato e devolve o lançamento', async () => {
    const mock = stubFetch({ entry: entry() }, 201)
    const body = { kind: 'EXPENSE', amountCents: 8000, occurredOn: '2026-11-20', category: 'Material', description: 'Luvas', marketing: false }

    const created = await createEntry(body)

    expect(lastCall(mock)).toEqual({ url: '/api/admin/finance/entries', method: 'POST', body })
    expect(created.id).toBe('e1')
  })

  it('updateEntry faz PATCH só com o que mudou', async () => {
    const mock = stubFetch({ entry: entry({ amountCents: 9000 }) })

    const updated = await updateEntry('e1', { amountCents: 9000 })

    expect(lastCall(mock)).toEqual({ url: '/api/admin/finance/entries/e1', method: 'PATCH', body: { amountCents: 9000 } })
    expect(updated.amountCents).toBe(9000)
  })

  it('deleteEntry faz DELETE e aceita 204', async () => {
    const mock = stubFetch(null, 204)

    await deleteEntry('e1')

    expect(lastCall(mock)).toMatchObject({ url: '/api/admin/finance/entries/e1', method: 'DELETE' })
  })
})

describe('ganho ligado a uma consulta sem nome de paciente', () => {
  it('a API pode mandar patientName nulo: a tela recebe um texto, nunca "null"', async () => {
    stubFetch({
      entries: [entry({ kind: 'INCOME', category: null, appointment: { id: 'a1', startsAt: '2026-11-20T12:00:00.000Z', serviceName: 'Botox', patientName: null } })],
      nextCursor: null,
    })

    const { entries } = await fetchEntries({ month: '2026-11' })

    expect(entries[0].appointment.patientName).toBe('Paciente sem nome')
  })
})

describe('valor da consulta', () => {
  it('fetchMissingIncome pede o mês e devolve as consultas realizadas sem valor e o cursor', async () => {
    const mock = stubFetch({ appointments: [appointment], nextCursor: 'c2' })

    const page = await fetchMissingIncome({ month: '2026-11' })

    expect(lastCall(mock).url).toBe('/api/admin/finance/appointments/missing-income?month=2026-11')
    expect(page.appointments[0]).toMatchObject({ id: 'a1', service: { name: 'Botox' } })
    expect(page.nextCursor).toBe('c2')
  })

  it('fetchMissingIncome com cursor pede a página seguinte (50 por página)', async () => {
    const mock = stubFetch({ appointments: [], nextCursor: null })

    const page = await fetchMissingIncome({ month: '2026-11', cursor: 'c2' })

    expect(lastCall(mock).url).toBe('/api/admin/finance/appointments/missing-income?month=2026-11&cursor=c2')
    expect(page.nextCursor).toBeNull()
  })

  it('fetchMissingIncome sem a lista é resposta inesperada', async () => {
    stubFetch({})

    await expect(fetchMissingIncome({ month: '2026-11' })).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })

  it('fetchIncome devolve o valor já informado e a sugestão (o preço do procedimento, se houver)', async () => {
    const mock = stubFetch({ appointmentId: 'a1', entry: null, suggestedAmountCents: 15000 })

    expect(await fetchIncome('a1')).toEqual({ entry: null, suggestedAmountCents: 15000, suggestion: null })
    expect(lastCall(mock).url).toBe('/api/admin/finance/appointments/a1/income')
  })

  it('sem preço cadastrado, a sugestão é null (campo vazio, sem valor inventado)', async () => {
    stubFetch({ appointmentId: 'a1', entry: entry({ kind: 'INCOME', amountCents: 12000 }), suggestedAmountCents: null })

    const income = await fetchIncome('a1')

    expect(income.suggestedAmountCents).toBeNull()
    expect(income.entry.amountCents).toBe(12000)
  })

  it('fetchIncome recusa uma sugestão que não é número nem null', async () => {
    stubFetch({ appointmentId: 'a1', entry: null, suggestedAmountCents: '150' })

    await expect(fetchIncome('a1')).rejects.toMatchObject({ code: 'UNEXPECTED_ERROR' })
  })

  it('saveIncome faz PUT do valor (0 vale: "sem cobrança") e devolve a consulta e o lançamento', async () => {
    const mock = stubFetch({ appointment: appointment, entry: entry({ kind: 'INCOME', amountCents: 0 }) })

    const result = await saveIncome('a1', { amountCents: 0 })

    expect(lastCall(mock)).toEqual({ url: '/api/admin/finance/appointments/a1/income', method: 'PUT', body: { amountCents: 0 } })
    expect(result.appointment.status).toBe('COMPLETED')
    expect(result.entry.amountCents).toBe(0)
  })

  it('saveIncome devolve os produtos que acabaram quando a chamada concluiu a consulta', async () => {
    const alert = { itemId: 'i1', name: 'Ácido', unit: 'frasco', quantity: 0, shortfall: 0 }
    stubFetch({ appointment, entry: entry({ kind: 'INCOME', amountCents: 100 }), stockAlerts: [alert] })

    expect((await saveIncome('a1', { amountCents: 100 })).stockAlerts).toEqual([alert])
  })

  it('saveIncome: sem a chave (só se corrigiu o valor de uma consulta já concluída), a lista é vazia', async () => {
    stubFetch({ appointment, entry: entry({ kind: 'INCOME', amountCents: 100 }) })

    expect((await saveIncome('a1', { amountCents: 100 })).stockAlerts).toEqual([])
  })
})
