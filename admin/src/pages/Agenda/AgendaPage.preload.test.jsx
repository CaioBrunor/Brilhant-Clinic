// @vitest-environment jsdom
import { cleanup, screen, waitFor } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { json, OWNER, RECEPTION, stubApi } from '../../test/api.js'
import { appointment, NOW, renderRoute, stubDialog, stubViewport, unstubDialog } from '../../test/agenda.jsx'
import { resetPreloaded } from '../../hooks/usePreloadWhenIdle.js'
import { AgendaPage } from './AgendaPage.jsx'

/*
 * "Informar valor" traz o zod e o formulário: o pacote do diálogo é baixado no tempo ocioso, depois da agenda
 * pronta, e só para quem pode informar valor (a proprietária). O carregador é um espião.
 */
const income = vi.hoisted(() => ({ loader: null }))

vi.mock('../../utils/lazyDialogs.js', async (importOriginal) => {
  const real = await importOriginal()

  return { ...real, loadIncomeDialog: (...args) => income.loader(...args) }
})

beforeAll(stubDialog)
afterAll(unstubDialog)

beforeEach(() => {
  resetPreloaded()
  income.loader = vi.fn(() => Promise.resolve({}))
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  vi.stubGlobal('requestIdleCallback', (callback) => setTimeout(callback, 0))
  vi.stubGlobal('cancelIdleCallback', (handle) => clearTimeout(handle))
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const pause = (ms = 60) => new Promise((resolve) => setTimeout(resolve, ms))

function renderAgenda({ staff, appointments = () => json({ data: { timeZone: 'America/Fortaleza', appointments: [appointment()] } }) }) {
  stubViewport({ desktop: false })
  stubApi({
    'GET /api/admin/appointments': appointments,
    'GET /api/admin/blocks': () => json({ data: { blocks: [] } }),
  })
  renderRoute(<AgendaPage />, { staff, path: '/agenda', entry: '/agenda' })
}

describe('Agenda: pré-carga do diálogo de valor', () => {
  it('a proprietária baixa o pacote uma vez, depois de a agenda estar pronta', async () => {
    renderAgenda({ staff: OWNER })

    await screen.findByText('1 consulta')
    await waitFor(() => expect(income.loader).toHaveBeenCalledTimes(1))
    await pause()

    expect(income.loader).toHaveBeenCalledTimes(1)
  })

  it('a recepção nunca baixa o pacote de dinheiro', async () => {
    renderAgenda({ staff: RECEPTION })

    await screen.findByText('1 consulta')
    await pause(100)

    expect(income.loader).not.toHaveBeenCalled()
  })

  it('nada é baixado enquanto a agenda ainda carrega', async () => {
    renderAgenda({ staff: OWNER, appointments: () => new Promise(() => {}) })

    await pause(100)

    expect(screen.getByText('Carregando a agenda')).toBeTruthy()
    expect(income.loader).not.toHaveBeenCalled()
  })

  it('com a economia de dados ligada, não baixa', async () => {
    vi.stubGlobal('navigator', { ...navigator, connection: { saveData: true } })
    renderAgenda({ staff: OWNER })

    await screen.findByText('1 consulta')
    await pause(100)

    expect(income.loader).not.toHaveBeenCalled()
  })
})
