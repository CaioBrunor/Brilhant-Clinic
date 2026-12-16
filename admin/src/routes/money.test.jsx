// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { StaffAuthProvider } from '../contexts/StaffAuthContext.jsx'
import { appointment, block, NOW, stubDialog, stubViewport, unstubDialog } from '../test/agenda.jsx'
import { apiError, json, OWNER, RECEPTION, sessionFor, stubApi } from '../test/api.js'
import { stockItem } from '../test/stock.js'
import { routeConfig } from './routeConfig.jsx'

vi.mock('../utils/navigation.js', async (importOriginal) => ({
  ...(await importOriginal()),
  replaceLocation: vi.fn(),
}))

/*
 * Isolamento do dinheiro (docs/painel-administrativo.md, seções 8 e 12.2): a recepção nunca vê a
 * rota, o item de menu nem um número em reais, e o painel nunca chama /finance/* para ela. Estes
 * testes usam uma SESSÃO DE RECEPÇÃO e respostas "maldosas": todas as rotas fora do Financeiro
 * trazem o valor-canário 987654 (R$ 9.876,54) em campos de dinheiro, e a lista de ações traz
 * `reportIncome`, que a API nunca mandaria para a recepção.
 */
const CANARY = 987654

beforeAll(async () => {
  await Promise.all([
    import('../pages/Agenda/AgendaPage.jsx'),
    import('../pages/Requests/RequestsPage.jsx'),
    import('../pages/NewAppointment/NewAppointmentPage.jsx'),
    import('../pages/Blocks/BlocksPage.jsx'),
    import('../pages/Account/AccountPage.jsx'),
    import('../pages/Finance/FinancePage.jsx'),
    import('../pages/Indicators/IndicatorsPage.jsx'),
    import('../pages/Sales/SalesPage.jsx'),
    import('../pages/Stock/StockPage.jsx'),
    import('../pages/Team/TeamPage.jsx'),
    import('../pages/Audit/AuditPage.jsx'),
    import('../pages/Settings/SettingsPage.jsx'),
    import('../pages/NotFound/NotFoundPage.jsx'),
  ])
  stubDialog()
})

afterAll(unstubDialog)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

// Uma consulta com campos de dinheiro que NÃO deveriam existir, e uma ação de valor que a recepção não tem.
const tainted = (overrides = {}) => ({
  ...appointment({ status: 'CONFIRMED', allowedActions: ['complete', 'noShow', 'reportIncome'], ...overrides }),
  amountCents: CANARY,
  priceCents: CANARY,
  revenueCents: CANARY,
  income: { amountCents: CANARY },
})

// Os números sem dinheiro de /indicators, com chaves de dinheiro que a API não deveria mandar.
const taintedIndicators = () => {
  const month = {
    attendances: { total: 4, byProfessional: [{ professionalId: 'p1', name: 'Brunna Emanuelly', count: 4 }] },
    absenteeism: { noShow: 1, expected: 4, percent: 25, withoutOutcome: 0 },
    cancellations: { byPatient: 1, byClinic: 0 },
    stockTurnover: { restocks: 1, byItem: [{ itemId: 'i1', name: 'Toxina', restocks: 1 }] },
    nps: { responses: 6, score: 50, promoters: 4, detractors: 1 },
    returnRate: { attendedPatients: 4, returningPatients: 2, percent: 50 },
    revenueCents: CANARY,
    cacCents: CANARY,
  }

  return { data: { month: '2026-11', previousMonth: '2026-10', timeZone: 'America/Fortaleza', current: month, previous: month } }
}

function renderAsReception(path, { desktop = true, routes = {} } = {}) {
  stubViewport({ desktop })
  const list = [tainted({ id: 'a1', startsAt: '2026-11-24T12:00:00.000Z', endsAt: '2026-11-24T13:00:00.000Z' })]
  const api = stubApi({
    'GET /api/admin/auth/me': () => json({ data: sessionFor(RECEPTION) }),
    'GET /api/admin/appointments': () => json({ data: { appointments: list } }),
    'GET /api/admin/appointments/pending': () =>
      json({ data: { requested: [], pendingApproval: [], awaitingOutcome: list, nextCursor: null } }),
    'GET /api/admin/appointments/pending-count': () => json({ data: { requested: 0, pendingApproval: 0, awaitingOutcome: 1 } }),
    'GET /api/admin/blocks': () => json({ data: { blocks: [block()] } }),
    'GET /api/admin/services': () =>
      json({ data: { services: [{ id: 's1', name: 'Botox', category: 'FACIAL_HARMONIZATION', durationMinutes: 60, active: true, priceCents: CANARY }] } }),
    'GET /api/admin/professionals': () => json({ data: { professionals: [{ id: 'p1', name: 'Brunna Emanuelly' }] } }),
    'GET /api/admin/indicators': () => json(taintedIndicators()),
    'GET /api/admin/stock/items': () =>
      // Valor do produto que a recepção NUNCA deve ver (a API não o manda; a tela também não o mostra se vier).
      json({ data: { items: [stockItem({ id: 'i1', name: 'Toxina', unit: 'ampola', quantity: 7, unitPriceCents: CANARY, priceCents: CANARY })] } }),
    ...routes,
  })
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] })
  render(
    <StaffAuthProvider>
      <RouterProvider router={router} />
    </StaffAuthProvider>,
  )

  return { api, router }
}

const requestedUrls = (api) => api.fetchMock.mock.calls.map(([url]) => String(url))
const financeCalls = (api) => requestedUrls(api).filter((url) => url.includes('/finance'))

function expectNoMoney(api) {
  const text = document.body.textContent
  expect(text).not.toMatch(/R\$/)
  expect(text).not.toMatch(/987654|9\.876|9876/)
  expect(text).not.toMatch(/Informar valor|Valor recebido|Corrigir valor|Financeiro|Gasto|Ganho/)
  expect(financeCalls(api)).toEqual([])
}

describe('recepção: a rota, o menu e os números do Financeiro', () => {
  it.each(['/financeiro', '/financeiro?mes=2026-10', '/vendas', '/vendas?mes=2026-10'])('abrir %s mostra "Sem permissão" e não chama a API de dinheiro', async (path) => {
    const { api } = renderAsReception(path)

    expect(await screen.findByRole('heading', { level: 1, name: 'Você não tem acesso a esta página' })).toBeTruthy()
    expect(screen.getByText('Esta área é só da proprietária.')).toBeTruthy()
    expect(financeCalls(api)).toEqual([])
    expect(document.body.textContent).not.toMatch(/R\$|Registro interno/)
  })

  it('o trilho não tem Financeiro', async () => {
    renderAsReception('/agenda')
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })

    const nav = screen.getByRole('navigation', { name: 'Principal' })
    expect(within(nav).queryByRole('link', { name: /Financeiro/ })).toBeNull()
  })

  it('no celular, nem a aba nem a folha "Mais" têm Financeiro', async () => {
    renderAsReception('/agenda', { desktop: false })
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })

    fireEvent.click(within(screen.getByRole('navigation', { name: 'Atalhos' })).getByRole('button', { name: 'Mais' }))

    const sheet = await screen.findByRole('dialog', { name: 'Mais' })
    expect(within(sheet).queryByRole('link', { name: /Financeiro/ })).toBeNull()
    expect(screen.queryByRole('link', { name: /Financeiro/ })).toBeNull()
  })
})

describe('recepção: o item e o menu de Vendas', () => {
  it('o trilho não tem Vendas', async () => {
    renderAsReception('/agenda')
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })

    const nav = screen.getByRole('navigation', { name: 'Principal' })
    expect(within(nav).queryByRole('link', { name: /Vendas/ })).toBeNull()
  })

  it('no celular, nem a aba nem a folha "Mais" têm Vendas', async () => {
    renderAsReception('/agenda', { desktop: false })
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })

    fireEvent.click(within(screen.getByRole('navigation', { name: 'Atalhos' })).getByRole('button', { name: 'Mais' }))

    const sheet = await screen.findByRole('dialog', { name: 'Mais' })
    expect(within(sheet).queryByRole('link', { name: /Vendas/ })).toBeNull()
    expect(screen.queryByRole('link', { name: /Vendas/ })).toBeNull()
  })

  it('abrir /vendas pelo endereço não pede o painel de vendas nem nenhum dado de /finance', async () => {
    const { api } = renderAsReception('/vendas')

    expect(await screen.findByRole('heading', { level: 1, name: 'Você não tem acesso a esta página' })).toBeTruthy()
    expect(requestedUrls(api).filter((url) => url.includes('/dashboard'))).toEqual([])
    expect(financeCalls(api)).toEqual([])
  })
})

describe('recepção: nenhuma tela mostra dinheiro, mesmo com a resposta trazendo', () => {
  it.each([
    ['Agenda (semana)', '/agenda', 'Agenda'],
    ['Pedidos', '/pedidos', 'Pedidos'],
    ['Nova consulta', '/consultas/nova', 'Nova consulta'],
    ['Bloqueios', '/bloqueios', 'Bloqueios'],
    ['Minha conta', '/conta', 'Minha conta'],
    ['Indicadores', '/indicadores', 'Indicadores'],
    ['Estoque', '/estoque', 'Estoque'],
  ])('%s', async (_label, path, title) => {
    const { api } = renderAsReception(path)

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeTruthy()
    // Espera a tela terminar de carregar os dados antes de olhar o texto.
    await waitFor(() => expect(document.querySelector('.skeleton')).toBeNull())
    await waitFor(() => expect(api.fetchMock.mock.calls.length).toBeGreaterThan(1))
    expectNoMoney(api)
  })

  it('Estoque: a recepção vê o produto e a quantidade, e nada de valor, nem no cartão, nem no resumo, nem nas folhas', async () => {
    const { api } = renderAsReception('/estoque')

    expect(await screen.findByRole('heading', { level: 3, name: 'Toxina' })).toBeTruthy()
    expect(document.querySelector('.stock-row__quantity').textContent).toBe('7 ampolas')
    expectNoMoney(api)

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar produto' }))
    expect(await screen.findByRole('dialog', { name: 'Adicionar produto' })).toBeTruthy()
    expect(screen.queryByLabelText('Valor de cada unidade')).toBeNull()
    expectNoMoney(api)
  })

  it('Agenda no celular, com o detalhe da consulta aberto: sem "Informar valor" nem "Marcar como realizada" com valor', async () => {
    const { api } = renderAsReception('/agenda', { desktop: false })

    fireEvent.click(await screen.findByRole('button', { name: /Maria Silva.*Abrir detalhes/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Maria Silva' })

    expect(within(dialog).getAllByRole('button').map((button) => button.getAttribute('aria-label') ?? button.textContent)).toEqual([
      'Fechar',
      'Compareceu',
      'Faltou',
    ])
    expectNoMoney(api)
  })

  it('Pedidos: o cartão "sem resultado" tem só Compareceu e Faltou, e "Compareceu" é a ação simples (sem diálogo de valor)', async () => {
    const { api } = renderAsReception('/pedidos', {
      routes: {
        'POST /api/admin/appointments/a1/complete': () => json({ data: { appointment: tainted({ id: 'a1', status: 'COMPLETED', allowedActions: [] }) } }),
      },
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Compareceu' }))
    const dialog = await screen.findByRole('dialog')

    expect(dialog.getAttribute('aria-labelledby')).toBeTruthy()
    expect(within(dialog).getByRole('heading', { level: 2 }).textContent).toBe('Marcar que o paciente compareceu?')
    expect(within(dialog).queryByRole('textbox')).toBeNull()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Compareceu' }))
    expect(await screen.findByText('Presença de Maria Silva registrada.')).toBeTruthy()
    expectNoMoney(api)
  })

  it('o painel não envia campo de dinheiro ao registrar uma consulta por fora', async () => {
    const { api } = renderAsReception('/consultas/nova', {
      routes: { 'POST /api/admin/appointments': () => apiError(409, 'SLOT_UNAVAILABLE') },
    })
    await screen.findByRole('option', { name: 'Botox' })

    fireEvent.change(screen.getByLabelText('Nome do paciente'), { target: { value: 'Joana' } })
    fireEvent.change(screen.getByLabelText('Telefone'), { target: { value: '(83) 98808-1231' } })
    fireEvent.change(screen.getByLabelText('Procedimento'), { target: { value: 's1' } })
    fireEvent.change(screen.getByLabelText('Hora'), { target: { value: '09' } })
    fireEvent.change(screen.getByLabelText('Minutos'), { target: { value: '00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar para aprovação' }))

    await screen.findByText('Este horário já está ocupado ou bloqueado.')
    const sent = api.fetchMock.mock.calls.find(([, options]) => options?.method === 'POST')[1].body

    expect(sent).not.toMatch(/price|amount|cents|income|valor/i)
    expectNoMoney(api)
  })
})

describe('proprietária: o dinheiro só existe depois de pedido ao Financeiro', () => {
  it('a agenda, mesmo com campos de dinheiro na resposta, não mostra valor (só o Financeiro mostra)', async () => {
    stubViewport({ desktop: true })
    stubApi({
      'GET /api/admin/auth/me': () => json({ data: sessionFor(OWNER) }),
      'GET /api/admin/appointments': () => json({ data: { appointments: [tainted()] } }),
      'GET /api/admin/appointments/pending-count': () => json({ data: { requested: 0, pendingApproval: 0, awaitingOutcome: 0 } }),
      'GET /api/admin/blocks': () => json({ data: { blocks: [] } }),
    })
    const router = createMemoryRouter(routeConfig, { initialEntries: ['/agenda'] })
    render(
      <StaffAuthProvider>
        <RouterProvider router={router} />
      </StaffAuthProvider>,
    )

    await screen.findByRole('button', { name: 'Maria Silva' })

    expect(document.body.textContent).not.toMatch(/R\$|987654|9\.876/)
  })
})
