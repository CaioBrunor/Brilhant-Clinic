// @vitest-environment jsdom
import { cleanup, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOW, renderRoute, stubViewport } from '../test/agenda.jsx'
import { apiError, OWNER, RECEPTION, stubApi } from '../test/api.js'
import { AgendaPage } from './Agenda/AgendaPage.jsx'
import { AuditPage } from './Audit/AuditPage.jsx'
import { BlocksPage } from './Blocks/BlocksPage.jsx'
import { FinancePage } from './Finance/FinancePage.jsx'
import { IndicatorsPage } from './Indicators/IndicatorsPage.jsx'
import { NewAppointmentPage } from './NewAppointment/NewAppointmentPage.jsx'
import { RequestsPage } from './Requests/RequestsPage.jsx'
import { SalesPage } from './Sales/SalesPage.jsx'
import { SettingsPage } from './Settings/SettingsPage.jsx'
import { StockPage } from './Stock/StockPage.jsx'
import { TeamPage } from './Team/TeamPage.jsx'

/*
 * QA manual 12.3, defeito M-5 (parte da tela): o limite geral de requisições responde 429 com
 * Retry-After. A carga de cada tela mostrava só "Não foi possível carregar…"; agora diz que houve
 * pedidos demais em pouco tempo e quanto esperar, no mesmo formato de tempo dos formulários.
 */
const MESSAGE = 'Muitos pedidos em pouco tempo. Tente de novo em 8 minutos.'

// Toda rota da API responde 429 (Retry-After de 445 s, como no QA).
const everythingLimited = new Proxy(
  {},
  { get: () => () => apiError(429, 'TOO_MANY_REQUESTS', 'Limite de requisições.', { 'Retry-After': '445' }) },
)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  stubViewport({ desktop: false })
  stubApi(everythingLimited)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('carga de tela com 429: mensagem de espera', () => {
  it.each([
    ['Agenda', AgendaPage, RECEPTION, '/agenda'],
    ['Pedidos', RequestsPage, RECEPTION, '/pedidos'],
    ['Bloqueios', BlocksPage, RECEPTION, '/bloqueios'],
    ['Estoque', StockPage, RECEPTION, '/estoque'],
    ['Equipe', TeamPage, OWNER, '/equipe'],
    ['Auditoria', AuditPage, OWNER, '/auditoria'],
    ['Vendas', SalesPage, OWNER, '/vendas'],
    ['Configurações', SettingsPage, OWNER, '/configuracoes'],
    ['Nova consulta', NewAppointmentPage, RECEPTION, '/consultas/nova'],
  ])('%s', async (_name, Page, staff, path) => {
    renderRoute(<Page />, { staff, path })

    const alerts = await screen.findAllByRole('alert')

    expect(alerts.some((alert) => alert.textContent.includes(MESSAGE))).toBe(true)
    expect(screen.queryAllByText(/Não foi possível carregar/)).toHaveLength(0)
    expect(screen.getAllByRole('button', { name: /Tentar novamente|Tentar de novo/ }).length).toBeGreaterThan(0)
  })

  it('Financeiro: cada seção que falha mostra a espera', async () => {
    renderRoute(<FinancePage />, { staff: OWNER, path: '/financeiro' })

    await screen.findAllByRole('alert')

    expect(screen.getAllByRole('alert').filter((alert) => alert.textContent.includes(MESSAGE))).toHaveLength(3)
  })

  it('Indicadores: cada grupo que falha mostra a espera', async () => {
    renderRoute(<IndicatorsPage />, { staff: OWNER, path: '/indicadores' })

    await screen.findAllByRole('alert')

    expect(screen.getAllByRole('alert').every((alert) => alert.textContent.includes(MESSAGE))).toBe(true)
    expect(screen.queryAllByText(/Não foi possível carregar/)).toHaveLength(0)
  })
})
