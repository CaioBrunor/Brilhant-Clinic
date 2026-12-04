// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { apiError, json, stubApi } from '../../test/api.js'
import { appointment, stubDialog, unstubDialog } from '../../test/agenda.jsx'
import { IncomeDialog } from './IncomeDialog.jsx'

const INCOME = 'GET /api/admin/finance/appointments/a1/income'
const SAVE = 'PUT /api/admin/finance/appointments/a1/income'
const COMPLETE = 'POST /api/admin/appointments/a1/complete'

beforeAll(stubDialog)
afterAll(unstubDialog)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const done = appointment({ status: 'COMPLETED', allowedActions: ['reportIncome'] })
const wireEntry = (cents) => ({
  id: 'e1',
  kind: 'INCOME',
  amountCents: cents,
  occurredOn: '2026-11-24',
  category: null,
  description: null,
  marketing: false,
  appointment: null,
})

function renderDialog({ mode = 'conclude', suggestion = 15000, entry = null, routes = {} } = {}) {
  const api = stubApi({
    [INCOME]: () => json({ data: { appointmentId: 'a1', entry, suggestedAmountCents: suggestion } }),
    ...routes,
  })
  const handlers = { onDone: vi.fn(), onConflict: vi.fn(), onClose: vi.fn() }
  render(<IncomeDialog appointment={appointment()} mode={mode} {...handlers} />)

  return { api, ...handlers }
}

const field = () => screen.findByLabelText('Valor')

describe('IncomeDialog: abrir', () => {
  it('"Valor recebido", com o aviso de que é registro interno e o pagamento é com a clínica', async () => {
    renderDialog()

    expect(screen.getByRole('dialog', { name: 'Valor recebido' })).toBeTruthy()
    await field()
    expect(screen.getByText('Registro interno. O pagamento é com a clínica.')).toBeTruthy()
  })

  it('o campo vem preenchido com o preço do procedimento e recebe o foco', async () => {
    renderDialog({ suggestion: 15000 })

    const input = await field()
    expect(input.value).toBe('150,00')
    await waitFor(() => expect(document.activeElement).toBe(input))
  })

  it('sem preço cadastrado, o campo vem vazio e nenhum texto fala em valor provisório', async () => {
    renderDialog({ suggestion: null })

    const input = await field()
    expect(input.value).toBe('')
    expect(screen.getByRole('dialog').textContent).not.toMatch(/provisório|estimado|fictício|R\$ \d/i)
  })

  it('ao corrigir, mostra o valor que já foi informado (não a sugestão)', async () => {
    renderDialog({ mode: 'correct', suggestion: 15000, entry: wireEntry(12000) })

    expect((await field()).value).toBe('120,00')
  })

  it('enquanto carrega, diz o que carrega; se falhar, avisa e deixa tentar de novo', async () => {
    let fail = true
    const { api } = renderDialog({
      routes: { [INCOME]: () => (fail ? apiError(500, 'INTERNAL_ERROR') : json({ data: { appointmentId: 'a1', entry: null, suggestedAmountCents: null } })) },
    })
    expect(screen.getByText('Carregando o valor')).toBeTruthy()

    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível carregar o valor.')
    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    await field()
    expect(api.callsTo(INCOME)).toHaveLength(2)
  })
})

describe('IncomeDialog: concluir com valor', () => {
  it('confirma com o valor em centavos e devolve a consulta como "complete"', async () => {
    const { api, onDone } = renderDialog({
      routes: { [SAVE]: () => json({ data: { appointment: done, entry: wireEntry(12345) } }) },
    })
    const input = await field()

    fireEvent.change(input, { target: { value: '123,45' } })
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como realizada' }))

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(JSON.parse(api.callsTo(SAVE)[0][1].body)).toEqual({ amountCents: 12345 })
    expect(onDone.mock.calls[0][0].status).toBe('COMPLETED')
    expect(onDone.mock.calls[0][1]).toBe('complete')
  })

  it('o Enter no campo envia', async () => {
    const { api, onDone } = renderDialog({
      routes: { [SAVE]: () => json({ data: { appointment: done, entry: wireEntry(15000) } }) },
    })
    await field()

    fireEvent.submit(screen.getByRole('dialog').querySelector('form'))

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(JSON.parse(api.callsTo(SAVE)[0][1].body)).toEqual({ amountCents: 15000 })
  })

  it('aceita 0 ("sem cobrança")', async () => {
    const { api, onDone } = renderDialog({
      routes: { [SAVE]: () => json({ data: { appointment: done, entry: wireEntry(0) } }) },
    })
    fireEvent.change(await field(), { target: { value: '0' } })

    fireEvent.click(screen.getByRole('button', { name: 'Marcar como realizada' }))

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(JSON.parse(api.callsTo(SAVE)[0][1].body)).toEqual({ amountCents: 0 })
  })

  it.each([
    ['vazio', '', 'Informe o valor. Use 0 se não houve cobrança.'],
    ['texto', 'abc', 'Informe um valor, como 150,00.'],
    ['negativo', '-5', 'Informe um valor, como 150,00.'],
    ['ponto como decimal', '12.50', 'Informe um valor, como 150,00.'],
  ])('valor %s: mostra o erro no campo e não envia nada', async (_label, typed, message) => {
    const { api } = renderDialog({ suggestion: null })
    fireEvent.change(await field(), { target: { value: typed } })

    fireEvent.click(screen.getByRole('button', { name: 'Marcar como realizada' }))

    expect(await screen.findByText(message)).toBeTruthy()
    expect((await field()).getAttribute('aria-invalid')).toBe('true')
    expect(api.callsTo(SAVE)).toHaveLength(0)
  })
})

describe('IncomeDialog: informar depois', () => {
  it('marca como realizada SEM valor (complete) e devolve a consulta como "complete"', async () => {
    const { api, onDone } = renderDialog({
      routes: { [COMPLETE]: () => json({ data: { appointment: { ...done, allowedActions: ['reportIncome', 'reopen'] } } }) },
    })
    await field()

    fireEvent.click(screen.getByRole('button', { name: 'Informar depois' }))

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(onDone.mock.calls[0][1]).toBe('complete')
    expect(api.callsTo(COMPLETE)).toHaveLength(1)
    expect(api.callsTo(SAVE)).toHaveLength(0)
  })

  it('é um botão discreto (ghost) e só existe ao concluir: ao corrigir um valor, não', async () => {
    renderDialog()
    await field()
    expect(screen.getByRole('button', { name: 'Informar depois' }).classList.contains('button--ghost')).toBe(true)

    cleanup()
    renderDialog({ mode: 'correct', entry: wireEntry(12000) })
    await field()
    expect(screen.queryByRole('button', { name: 'Informar depois' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Salvar valor' })).toBeTruthy()
  })
})

describe('IncomeDialog: falhas', () => {
  it('409: avisa quem chamou para recarregar a consulta', async () => {
    const { onConflict, onDone } = renderDialog({ routes: { [SAVE]: () => apiError(409, 'INVALID_TRANSITION') } })
    await field()

    fireEvent.click(screen.getByRole('button', { name: 'Marcar como realizada' }))

    await waitFor(() => expect(onConflict).toHaveBeenCalledTimes(1))
    expect(onDone).not.toHaveBeenCalled()
  })

  it('OUTCOME_TOO_EARLY: explica no diálogo, que continua aberto', async () => {
    const { onClose } = renderDialog({ routes: { [SAVE]: () => apiError(409, 'OUTCOME_TOO_EARLY') } })
    await field()

    fireEvent.click(screen.getByRole('button', { name: 'Marcar como realizada' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Ainda não dá para marcar o resultado: a consulta ainda não começou.')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('403 e rede: aviso no diálogo e dá para tentar de novo', async () => {
    let up = false
    const { onDone } = renderDialog({
      routes: {
        [SAVE]: () => {
          if (!up) {
            throw new TypeError('Failed to fetch')
          }
          return json({ data: { appointment: done, entry: wireEntry(15000) } })
        },
      },
    })
    await field()

    fireEvent.click(screen.getByRole('button', { name: 'Marcar como realizada' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível falar com o servidor')

    up = true
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como realizada' }))
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
  })

  it('422 do servidor no valor: aparece no campo', async () => {
    renderDialog({
      routes: {
        [SAVE]: () =>
          json({ error: { code: 'VALIDATION_ERROR', message: 'x', details: [{ field: 'amountCents', message: 'Valor alto demais.' }] } }, { status: 422 }),
      },
    })
    await field()

    fireEvent.click(screen.getByRole('button', { name: 'Marcar como realizada' }))

    expect(await screen.findByText('Valor alto demais.')).toBeTruthy()
  })

  it('sem conexão, os botões que gravam ficam desabilitados', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    renderDialog()
    await field()

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Marcar como realizada' }).hasAttribute('disabled')).toBe(true)
    expect(within(dialog).getByRole('button', { name: 'Informar depois' }).hasAttribute('disabled')).toBe(true)
  })

  it('"Voltar" fecha sem gravar nada', async () => {
    const { api, onClose } = renderDialog()
    await field()

    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(api.callsTo(SAVE)).toHaveLength(0)
  })
})
