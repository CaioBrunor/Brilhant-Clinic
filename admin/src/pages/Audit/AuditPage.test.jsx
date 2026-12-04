// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOW, renderRoute, stubViewport } from '../../test/agenda.jsx'
import { apiError, json, OWNER, stubApi } from '../../test/api.js'
import { AuditPage } from './AuditPage.jsx'

const LIST = 'GET /api/admin/audit'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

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

function renderPage({ routes = {}, desktop = true } = {}) {
  stubViewport({ desktop })
  const api = stubApi({ [LIST]: () => json({ data: { events: [event()], nextCursor: null } }), ...routes })
  renderRoute(<AuditPage />, { staff: OWNER, path: '/auditoria' })

  return api
}

const urlsTo = (api) => api.callsTo(LIST).map(([url]) => String(url))

describe('período', () => {
  it('abre nos últimos 7 dias, hoje inclusive', async () => {
    const api = renderPage()

    expect(await screen.findByRole('heading', { level: 1, name: 'Auditoria' })).toBeTruthy()
    await screen.findByRole('table')

    expect(urlsTo(api)).toEqual(['/api/admin/audit?from=2026-11-18&to=2026-11-24'])
    expect(screen.getByLabelText('De').value).toBe('2026-11-18')
    expect(screen.getByLabelText('Até').value).toBe('2026-11-24')
  })

  it('"Filtrar" aplica o novo período; mudar a data sozinha não chama a API', async () => {
    const api = renderPage()
    await screen.findByRole('table')

    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-11-01' } })
    expect(api.callsTo(LIST)).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }))

    await waitFor(() => expect(urlsTo(api)).toContain('/api/admin/audit?from=2026-11-01&to=2026-11-24'))
  })

  it('data inicial depois da final: o erro aparece no campo e nada é pedido', async () => {
    const api = renderPage()
    await screen.findByRole('table')

    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-11-25' } })
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }))

    expect(await screen.findByText('A data inicial não pode ser depois da final.')).toBeTruthy()
    expect(api.callsTo(LIST)).toHaveLength(1)
  })

  it('mais de 366 dias: o erro aparece no campo final e nada é pedido', async () => {
    const api = renderPage()
    await screen.findByRole('table')

    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2025-01-01' } })
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }))

    expect(await screen.findByText('Escolha um período de até 366 dias.')).toBeTruthy()
    expect(api.callsTo(LIST)).toHaveLength(1)
  })

  it('data apagada: pede a data', async () => {
    renderPage()
    await screen.findByRole('table')

    fireEvent.change(screen.getByLabelText('Até'), { target: { value: '' } })
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }))

    expect(await screen.findByText('Informe a data final.')).toBeTruthy()
  })
})

describe('lista no computador (tabela)', () => {
  it('mostra data e hora, quem, a ação em texto de equipe e o detalhe', async () => {
    renderPage()

    const table = await screen.findByRole('table', { name: 'Ações registradas' })
    const headers = within(table).getAllByRole('columnheader').map((header) => header.textContent)
    const cells = within(within(table).getAllByRole('row')[1]).getAllByRole('cell').map((cell) => cell.textContent)

    expect(headers).toEqual(['Data e hora', 'Quem', 'Ação', 'Detalhe'])
    expect(cells).toEqual(['24/11/2026 às 12:00', 'Maria Souza (recepção)', 'Confirmou pedido', 'Aguardando confirmação → Confirmada'])
  })

  it('nunca mostra o código interno, o id da consulta nem chaves desconhecidas', async () => {
    renderPage({
      routes: {
        [LIST]: () =>
          json({
            data: {
              events: [
                event({ details: { from: 'REQUESTED', to: 'CONFIRMED', patientName: 'Joana Secreta', amountCents: 987654 } }),
                event({ id: 'ev2', action: 'algo.novo', details: { x: 1 } }),
              ],
              nextCursor: null,
            },
          }),
      },
    })

    const table = await screen.findByRole('table')

    expect(table.textContent).not.toMatch(/appointment\.confirmed|algo\.novo|a1|Joana Secreta|987654/)
    expect(within(table).getByText('Ação registrada')).toBeTruthy()
  })

  it('evento sem autor aparece como "Sistema"', async () => {
    renderPage({
      routes: { [LIST]: () => json({ data: { events: [event({ action: 'staff.login_refused', actor: null, details: { count: 4 } })], nextCursor: null } }) },
    })

    const table = await screen.findByRole('table')

    expect(within(table).getByText('Sistema')).toBeTruthy()
    expect(within(table).getByText('Entradas recusadas')).toBeTruthy()
    expect(within(table).getByText('4 tentativas recusadas')).toBeTruthy()
  })
})

describe('lista no celular', () => {
  it('uma linha por ação, com a ação, "Quem · data e hora" e o detalhe', async () => {
    renderPage({ desktop: false })

    const list = await screen.findByRole('list', { name: 'Ações registradas' })

    expect(screen.queryByRole('table')).toBeNull()
    expect(within(list).getByText('Confirmou pedido')).toBeTruthy()
    expect(within(list).getByText('Maria Souza (recepção) · 24/11/2026 às 12:00')).toBeTruthy()
    expect(within(list).getByText('Aguardando confirmação → Confirmada')).toBeTruthy()
  })
})

describe('estados', () => {
  it('período sem ações: mostra o vazio', async () => {
    renderPage({ routes: { [LIST]: () => json({ data: { events: [], nextCursor: null } }) } })

    expect(await screen.findByText('Nenhuma ação registrada neste período.')).toBeTruthy()
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('erro ao carregar: aviso e "Tentar novamente"', async () => {
    let attempt = 0
    renderPage({ routes: { [LIST]: () => (attempt++ === 0 ? apiError(500, 'INTERNAL_ERROR') : json({ data: { events: [event()], nextCursor: null } })) } })

    expect(await screen.findByText('Não foi possível carregar a auditoria.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByRole('table')).toBeTruthy()
  })

  it('período recusado pelo servidor (422): pede para conferir o período', async () => {
    renderPage({ routes: { [LIST]: () => apiError(422, 'VALIDATION_ERROR') } })

    expect(await screen.findByText('Confira o período e tente de novo.')).toBeTruthy()
  })
})

describe('Carregar mais', () => {
  it('junta a página seguinte à lista, pelo cursor, e some quando acaba', async () => {
    const api = renderPage({
      routes: {
        [LIST]: ({ url }) =>
          json(
            url.includes('cursor=c2')
              ? { data: { events: [event({ id: 'ev2', action: 'block.deleted', details: { allDay: true, blockCreatedByRole: 'OWNER' } })], nextCursor: null } }
              : { data: { events: [event()], nextCursor: 'c2' } },
          ),
      },
    })
    await screen.findByRole('table')

    fireEvent.click(screen.getByRole('button', { name: 'Carregar mais' }))

    expect(await screen.findByText('A recepção apagou um bloqueio da proprietária')).toBeTruthy()
    expect(screen.getByText('Confirmou pedido')).toBeTruthy()
    expect(urlsTo(api)[1]).toBe('/api/admin/audit?from=2026-11-18&to=2026-11-24&cursor=c2')
    expect(screen.getByText('Dia inteiro')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
  })

  it('falha ao carregar mais: avisa e mantém a lista e o botão', async () => {
    renderPage({
      routes: {
        [LIST]: ({ url }) => (url.includes('cursor=') ? apiError(500, 'UNEXPECTED_ERROR') : json({ data: { events: [event()], nextCursor: 'c2' } })),
      },
    })
    await screen.findByRole('table')

    fireEvent.click(screen.getByRole('button', { name: 'Carregar mais' }))

    expect(await screen.findByText('Não foi possível carregar mais ações.')).toBeTruthy()
    expect(screen.getByText('Confirmou pedido')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Carregar mais' })).toBeTruthy()
  })

  it('trocar o período descarta as páginas extras', async () => {
    renderPage({
      routes: {
        [LIST]: ({ url }) => {
          if (url.includes('cursor=c2')) {
            return json({ data: { events: [event({ id: 'ev2', action: 'block.deleted', details: null })], nextCursor: null } })
          }

          return json({ data: { events: [event()], nextCursor: url.includes('from=2026-11-18') ? 'c2' : null } })
        },
      },
    })
    await screen.findByRole('table')
    fireEvent.click(screen.getByRole('button', { name: 'Carregar mais' }))
    await screen.findByText('Apagou bloqueio')

    fireEvent.change(screen.getByLabelText('De'), { target: { value: '2026-11-10' } })
    fireEvent.click(screen.getByRole('button', { name: 'Filtrar' }))

    await waitFor(() => expect(screen.queryByText('Apagou bloqueio')).toBeNull())
    expect(await screen.findByText('Confirmou pedido')).toBeTruthy()
  })
})
