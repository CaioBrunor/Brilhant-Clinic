// @vitest-environment jsdom
import { cleanup, configure, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { json, OWNER, stubApi } from '../../test/api.js'
import { appointment, NOW, renderRoute, stubDialog, stubViewport, unstubDialog } from '../../test/agenda.jsx'
import { resetPreloaded } from '../../hooks/usePreloadWhenIdle.js'
import { FinancePage } from './FinancePage.jsx'

// Os diálogos são carregados sob demanda: com a máquina ocupada (suíte inteira em paralelo), o primeiro
// carregamento passa do 1 s padrão do findBy. O mesmo ajuste dos testes de rota.
configure({ asyncUtilTimeout: 5000 })

/*
 * O formulário de lançamento e o diálogo de valor são baixados ao abrir (e no tempo ocioso, depois da tela
 * pronta). Os carregadores são trocados por funções que o teste controla; por padrão, baixam o módulo de verdade.
 */
const loaders = vi.hoisted(() => ({ income: null, entry: null }))

vi.mock('../../utils/lazyDialogs.js', async (importOriginal) => {
  const real = await importOriginal()

  return {
    ...real,
    loadIncomeDialog: (...args) => (loaders.income ?? real.loadIncomeDialog)(...args),
    loadEntryForm: (...args) => (loaders.entry ?? real.loadEntryForm)(...args),
  }
})

const realIncome = () => import('../../components/IncomeDialog/IncomeDialog.jsx')
const realEntry = () => import('../../components/EntryForm/EntryForm.jsx')
const SLOW = { timeout: 15000 }

beforeAll(stubDialog)
afterAll(unstubDialog)

beforeEach(() => {
  resetPreloaded()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
  loaders.income = null
  loaders.entry = null
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const manual = { id: 'e1', kind: 'EXPENSE', amountCents: 8000, occurredOn: '2026-11-20', category: 'Material', description: 'Luvas', marketing: false, appointment: null }
const done = appointment({
  id: 'a9',
  status: 'COMPLETED',
  startsAt: '2026-11-18T12:00:00.000Z',
  endsAt: '2026-11-18T13:00:00.000Z',
  patient: { type: 'ACCOUNT', name: 'Carla Dias', phone: '+5583988081231' },
  service: { id: 's1', name: 'Facetas' },
  allowedActions: ['reportIncome'],
})

function renderFinance() {
  stubViewport({ desktop: true })
  const api = stubApi({
    'GET /api/admin/finance/entries': () => json({ data: { entries: [manual], nextCursor: null } }),
    'GET /api/admin/finance/appointments/missing-income': () => json({ data: { appointments: [done], nextCursor: null } }),
    'GET /api/admin/finance/categories': () => json({ data: { categories: ['Material'] } }),
    'GET /api/admin/finance/fixed-expenses': () => json({ data: { currentMonth: '2026-11', fixedExpenses: [] } }),
    'GET /api/admin/finance/appointments/a9/income': () => json({ data: { appointmentId: 'a9', entry: null, suggestedAmountCents: null } }),
  })
  renderRoute(<FinancePage />, { staff: OWNER, path: '/financeiro', entry: '/financeiro' })

  return api
}

const newEntryButton = () => within(document.querySelector('.finance-page__entries-header')).getByRole('button', { name: /Novo lançamento|Abrindo/ })

describe('Financeiro: o formulário e o diálogo de valor são baixados ao abrir', () => {
  it('"Novo lançamento": o pacote só é pedido ao clicar, o botão fica "Abrindo…" e depois abre a folha', async () => {
    let release
    loaders.entry = vi.fn(() => new Promise((resolve) => (release = () => resolve(realEntry()))))
    renderFinance()
    await screen.findByText('Luvas')

    expect(loaders.entry).not.toHaveBeenCalled()
    fireEvent.click(newEntryButton())

    const busy = newEntryButton()
    expect(busy.textContent).toContain('Abrindo')
    expect(busy.hasAttribute('disabled')).toBe(true)
    expect(screen.queryByRole('dialog')).toBeNull()

    release()

    expect(await screen.findByRole('dialog', { name: 'Novo lançamento' }, SLOW)).toBeTruthy()
    expect(newEntryButton().textContent).toContain('Novo lançamento')
  }, 20000)

  it('"Informar valor" (consultas sem valor): só o botão dessa consulta fica "Abrindo…"', async () => {
    let release
    loaders.income = vi.fn(() => new Promise((resolve) => (release = () => resolve(realIncome()))))
    renderFinance()
    const button = await screen.findByRole('button', { name: 'Informar valor da consulta de Carla Dias' })

    fireEvent.click(button)

    const busy = document.querySelectorAll('button[aria-busy="true"]')
    expect(busy).toHaveLength(1)
    expect(busy[0].textContent).toContain('Abrindo')
    expect(busy[0].hasAttribute('disabled')).toBe(true)
    expect(busy[0]).toBe(screen.getByRole('button', { name: 'Informar valor da consulta de Carla Dias' }))
    release()

    expect(await screen.findByRole('dialog', { name: 'Valor recebido' }, SLOW)).toBeTruthy()
  }, 20000)

  it('se o pacote do formulário falhar: aviso com "Tentar de novo", que baixa outra vez e abre a folha', async () => {
    loaders.entry = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch dynamically imported module'))
    loaders.entry.mockImplementation(realEntry)
    renderFinance()
    await screen.findByText('Luvas')

    fireEvent.click(newEntryButton())

    expect(await screen.findByText('Não foi possível abrir. Verifique a conexão e tente de novo.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(newEntryButton().hasAttribute('disabled')).toBe(false)

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByRole('dialog', { name: 'Novo lançamento' }, SLOW)).toBeTruthy()
    expect(screen.queryByText('Não foi possível abrir. Verifique a conexão e tente de novo.')).toBeNull()
    expect(loaders.entry.mock.calls.length).toBeGreaterThanOrEqual(2)
  }, 20000)

  it('se o pacote do diálogo de valor falhar, "Tentar de novo" também funciona', async () => {
    loaders.income = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch'))
    loaders.income.mockImplementation(realIncome)
    renderFinance()

    fireEvent.click(await screen.findByRole('button', { name: 'Informar valor da consulta de Carla Dias' }))
    expect(await screen.findByText('Não foi possível abrir. Verifique a conexão e tente de novo.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))

    expect(await screen.findByRole('dialog', { name: 'Valor recebido' }, SLOW)).toBeTruthy()
  }, 20000)

  it('ao fechar o diálogo de valor, o foco volta ao botão que o abriu', async () => {
    loaders.income = realIncome
    renderFinance()
    const button = await screen.findByRole('button', { name: 'Informar valor da consulta de Carla Dias' })
    button.focus()

    fireEvent.click(button)
    const dialog = await screen.findByRole('dialog', { name: 'Valor recebido' }, SLOW)
    const back = await within(dialog).findByRole('button', { name: 'Voltar' })
    back.focus()

    fireEvent.click(back)

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Informar valor da consulta de Carla Dias' }))
  }, 20000)

  it('passar o ponteiro sobre "Novo lançamento" começa o download, sem abrir nada', async () => {
    loaders.entry = vi.fn(realEntry)
    renderFinance()
    await screen.findByText('Luvas')

    fireEvent.pointerEnter(newEntryButton())

    expect(loaders.entry).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('depois de a tela pronta, os dois pacotes são baixados uma vez, no tempo ocioso', async () => {
    vi.stubGlobal('requestIdleCallback', (callback) => setTimeout(callback, 0))
    vi.stubGlobal('cancelIdleCallback', (handle) => clearTimeout(handle))
    loaders.entry = vi.fn(realEntry)
    loaders.income = vi.fn(realIncome)
    renderFinance()

    await screen.findByText('Luvas')
    await waitFor(() => expect(loaders.entry).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(loaders.income).toHaveBeenCalledTimes(1))
    await new Promise((resolve) => setTimeout(resolve, 50))

    expect(loaders.entry).toHaveBeenCalledTimes(1)
    expect(loaders.income).toHaveBeenCalledTimes(1)
  })

  it('nada é baixado enquanto a tela ainda carrega', async () => {
    vi.stubGlobal('requestIdleCallback', (callback) => setTimeout(callback, 0))
    vi.stubGlobal('cancelIdleCallback', (handle) => clearTimeout(handle))
    loaders.entry = vi.fn(realEntry)
    loaders.income = vi.fn(realIncome)
    stubViewport({ desktop: true })
    stubApi({
      'GET /api/admin/finance/entries': () => new Promise(() => {}),
      'GET /api/admin/finance/appointments/missing-income': () => new Promise(() => {}),
      'GET /api/admin/finance/categories': () => json({ data: { categories: [] } }),
    })
    renderRoute(<FinancePage />, { staff: OWNER, path: '/financeiro', entry: '/financeiro' })

    await new Promise((resolve) => setTimeout(resolve, 100))

    expect(loaders.entry).not.toHaveBeenCalled()
    expect(loaders.income).not.toHaveBeenCalled()
  })
})
