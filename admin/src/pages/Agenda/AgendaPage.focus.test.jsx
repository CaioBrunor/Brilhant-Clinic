// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { json, RECEPTION, stubApi } from '../../test/api.js'
import { appointment, NOW, renderRoute, stubDialog, stubViewport, unstubDialog } from '../../test/agenda.jsx'
import { AgendaPage } from './AgendaPage.jsx'

/*
 * QA manual 12.3 (2026-12-04), defeito M-1: com o teclado, depois de marcar "Faltou" (ou
 * "Compareceu") e fechar a folha, o foco ia para o <body>. O navegador devolve o foco ao botão que
 * abriu o <dialog> só se esse botão ainda estiver no documento; a Agenda recarrega a lista com o
 * esqueleto no lugar das linhas (useApiResource volta a "loading"), e o botão é desmontado.
 * O jsdom não devolve o foco sozinho; por isso o teste confere a condição de que o navegador
 * depende: a linha que abriu a folha continua o MESMO elemento no documento depois do recarregamento.
 */
beforeAll(stubDialog)
afterAll(unstubDialog)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('Agenda: foco depois de uma ação na folha de detalhe', () => {
  it('a linha que abriu a folha continua no documento depois de marcar a falta e recarregar a lista', async () => {
    stubViewport({ desktop: false })
    const started = appointment({
      status: 'CONFIRMED',
      startsAt: '2026-11-24T12:00:00.000Z',
      endsAt: '2026-11-24T13:00:00.000Z',
      allowedActions: ['complete', 'noShow'],
    })
    const absent = { ...started, status: 'NO_SHOW', allowedActions: [] }
    let marked = false
    const api = stubApi({
      'GET /api/admin/appointments': () =>
        json({ data: { timeZone: 'America/Fortaleza', appointments: [marked ? absent : started] } }),
      'GET /api/admin/blocks': () => json({ data: { blocks: [] } }),
      'POST /api/admin/appointments/a1/no-show': () => {
        marked = true
        return json({ data: { appointment: absent } })
      },
    })
    renderRoute(<AgendaPage />, { staff: RECEPTION, path: '/agenda' })

    const opener = await screen.findByRole('button', { name: /Maria Silva.*Abrir detalhes/ })
    fireEvent.click(opener)
    const sheet = await screen.findByRole('dialog', { name: 'Maria Silva' })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Faltou' }))
    fireEvent.click(
      within(screen.getByRole('dialog', { name: 'Marcar falta?' })).getByRole('button', { name: 'Marcar falta' }),
    )

    expect(await within(sheet).findByText('Falta de Maria Silva registrada.')).toBeTruthy()
    // A lista foi recarregada (2 consultas à API) e voltou a ter a linha.
    await waitFor(() => expect(api.callsTo('GET /api/admin/appointments').length).toBeGreaterThanOrEqual(2))
    await waitFor(() => expect(screen.getAllByRole('button', { name: /Maria Silva.*Abrir detalhes/ }).length).toBeGreaterThan(0))

    // O elemento que abriu a folha precisa ser o mesmo, ainda no documento: é a ele que o foco volta.
    expect(opener.isConnected).toBe(true)
  })
})
