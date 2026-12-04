// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { json, stubApi } from '../../test/api.js'
import { AppointmentActions } from './AppointmentActions.jsx'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

afterAll(() => {
  delete HTMLDialogElement.prototype.showModal
  delete HTMLDialogElement.prototype.close
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const appointment = (allowedActions) => ({
  id: 'a1',
  status: 'CONFIRMED',
  source: 'SITE',
  startsAt: '2026-11-24T12:00:00.000Z',
  endsAt: '2026-11-24T13:00:00.000Z',
  service: { id: 's1', name: 'Botox' },
  professional: { id: 'p1', name: 'Brunna Emanuelly' },
  patient: { type: 'ACCOUNT', name: 'Maria Silva', phone: '+5583988081231' },
  createdAt: null,
  createdBy: null,
  allowedActions,
})

function renderActions({ actions, role = 'OWNER', only, loadIncomeDialog } = {}) {
  const handlers = { onDone: vi.fn(), onConflict: vi.fn() }
  render(
    <AppointmentActions
      appointment={appointment(actions)}
      staffRole={role}
      only={only}
      loadIncomeDialog={loadIncomeDialog}
      {...handlers}
    />,
  )
  return handlers
}

// O carregador do diálogo de valor, trocado por um que o teste controla (cada teste tem o seu).
const realDialog = () => import('../IncomeDialog/IncomeDialog.jsx')
const incomeApi = () =>
  stubApi({
    'GET /api/admin/finance/appointments/a1/income': () => json({ data: { appointmentId: 'a1', entry: null, suggestedAmountCents: null } }),
  })

// O botão da linha de ações (o diálogo, aberto, tem outro com o mesmo nome).
const actionButton = (name) => within(document.querySelector('.appointment-actions')).getByRole('button', { name })

const buttonNames = () => screen.queryAllByRole('button').map((button) => button.textContent)

// Tempo folgado: na primeira vez, importar e transformar o diálogo (zod, formulário) leva alguns segundos.
const SLOW_IMPORT = { timeout: 15000 }

describe('AppointmentActions', () => {
  it('mostra só as ações de allowedActions, na ordem: principal primeiro, difíceis depois', () => {
    renderActions({ actions: ['cancel', 'noShow', 'complete'] })

    expect(buttonNames()).toEqual(['Marcar como realizada', 'Faltou', 'Cancelar consulta'])
  })

  it('o que não está permitido não aparece (não é oferecido nem desabilitado)', () => {
    renderActions({ actions: ['complete'], role: 'RECEPTION' })

    expect(buttonNames()).toEqual(['Compareceu'])
    expect(screen.queryByRole('button', { name: 'Cancelar consulta' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Desfazer resultado' })).toBeNull()
  })

  it('sem nenhuma ação permitida, não renderiza nada', () => {
    renderActions({ actions: [] })

    expect(document.querySelector('.appointment-actions')).toBeNull()
  })

  it('`only` limita as ações ao contexto (o cartão de Pedidos mostra só as do grupo)', () => {
    renderActions({ actions: ['confirm', 'decline', 'cancel'], only: ['confirm', 'decline'] })

    expect(buttonNames()).toEqual(['Confirmar', 'Recusar'])
  })

  it('as ações difíceis usam o botão de alerta e a principal, o primário', () => {
    renderActions({ actions: ['confirm', 'decline'] })

    expect(screen.getByRole('button', { name: 'Confirmar' }).classList.contains('button--primary')).toBe(true)
    expect(screen.getByRole('button', { name: 'Recusar' }).classList.contains('button--alert')).toBe(true)
  })

  it('para a recepção, reportIncome nunca vira botão nem diálogo, mesmo que a lista o traga', () => {
    renderActions({ actions: ['reportIncome', 'complete'], role: 'RECEPTION' })

    expect(buttonNames()).toEqual(['Compareceu'])
  })

  it('proprietária: "Marcar como realizada" abre o diálogo de VALOR (e não o de confirmação simples)', async () => {
    stubApi({ 'GET /api/admin/finance/appointments/a1/income': () => json({ data: { appointmentId: 'a1', entry: null, suggestedAmountCents: 15000 } }) })
    renderActions({ actions: ['complete', 'reportIncome', 'noShow'] })

    expect(buttonNames()).toEqual(['Marcar como realizada', 'Faltou'])
    fireEvent.click(screen.getByRole('button', { name: 'Marcar como realizada' }))

    expect(await screen.findByRole('dialog', { name: 'Valor recebido' })).toBeTruthy()
    expect((await screen.findByLabelText('Valor')).value).toBe('150,00')
  })

  it('consulta já realizada: a proprietária vê "Informar valor"', () => {
    render(
      <AppointmentActions appointment={{ ...appointment(['reportIncome', 'reopen']), status: 'COMPLETED' }} staffRole="OWNER" onDone={() => {}} onConflict={() => {}} />,
    )

    expect(buttonNames()).toEqual(['Informar valor', 'Desfazer resultado'])
  })

  it('o diálogo de valor devolve a consulta e a ação "complete" ao concluir', async () => {
    stubApi({
      'GET /api/admin/finance/appointments/a1/income': () => json({ data: { appointmentId: 'a1', entry: null, suggestedAmountCents: null } }),
      'PUT /api/admin/finance/appointments/a1/income': () =>
        json({ data: { appointment: { ...appointment([]), status: 'COMPLETED' }, entry: { id: 'e1', kind: 'INCOME', amountCents: 9000, occurredOn: '2026-11-24', category: null, description: null, marketing: false, appointment: null } } }),
    })
    const { onDone } = renderActions({ actions: ['reportIncome'] })

    fireEvent.click(screen.getByRole('button', { name: 'Marcar como realizada' }))
    fireEvent.change(await screen.findByLabelText('Valor'), { target: { value: '90' } })
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Marcar como realizada' }))

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(onDone.mock.calls[0][0].status).toBe('COMPLETED')
    expect(onDone.mock.calls[0][1]).toBe('complete')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('o contexto do cartão de Pedidos (only: complete) também mostra o valor para a proprietária', () => {
    renderActions({ actions: ['complete', 'reportIncome', 'noShow', 'cancel'], only: ['complete', 'noShow'] })

    expect(buttonNames()).toEqual(['Marcar como realizada', 'Faltou'])
  })

  it('escolher uma ação abre o diálogo dela; o diálogo confirma e devolve a consulta e a ação', async () => {
    stubApi({
      'POST /api/admin/appointments/a1/no-show': () =>
        json({ data: { appointment: { ...appointment([]), status: 'NO_SHOW' } } }),
    })
    const { onDone } = renderActions({ actions: ['noShow'] })

    fireEvent.click(screen.getByRole('button', { name: 'Faltou' }))
    const dialog = screen.getByRole('dialog', { name: 'Marcar falta?' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Marcar falta' }))

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(onDone.mock.calls[0][0].status).toBe('NO_SHOW')
    expect(onDone.mock.calls[0][1]).toBe('noShow')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('"Voltar" no diálogo fecha sem agir', () => {
    const { onDone } = renderActions({ actions: ['decline'] })

    fireEvent.click(screen.getByRole('button', { name: 'Recusar' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Voltar' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(onDone).not.toHaveBeenCalled()
  })

  it('409: fecha o diálogo e avisa quem chamou para recarregar', async () => {
    stubApi({
      'POST /api/admin/appointments/a1/confirm': () =>
        json({ error: { code: 'INVALID_TRANSITION', message: 'x' } }, { status: 409 }),
    })
    const { onConflict } = renderActions({ actions: ['confirm'] })

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmar pedido' }))

    await waitFor(() => expect(onConflict).toHaveBeenCalledTimes(1))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('sem conexão, todos os botões que gravam ficam desabilitados', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    renderActions({ actions: ['confirm', 'decline'] })

    expect(screen.getAllByRole('button').every((button) => button.hasAttribute('disabled'))).toBe(true)
  })

  describe('diálogo de valor baixado ao abrir', () => {
    it('só é baixado quando a pessoa clica; enquanto baixa, o botão mostra "Abrindo…" e fica desabilitado', async () => {
      incomeApi()
      let release
      const loadIncomeDialog = vi.fn(() => new Promise((resolve) => (release = () => resolve(realDialog()))))
      renderActions({ actions: ['reportIncome'], loadIncomeDialog })

      expect(loadIncomeDialog).not.toHaveBeenCalled()
      fireEvent.click(screen.getByRole('button', { name: 'Marcar como realizada' }))

      const busy = screen.getByRole('button', { name: /Abrindo/ })
      expect(busy.hasAttribute('disabled')).toBe(true)
      expect(busy.getAttribute('aria-busy')).toBe('true')
      expect(loadIncomeDialog).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('dialog')).toBeNull()

      release()

      expect(await screen.findByRole('dialog', { name: 'Valor recebido' }, SLOW_IMPORT)).toBeTruthy()
      expect(actionButton('Marcar como realizada').hasAttribute('disabled')).toBe(false)
    }, 20000)

    it('se o download falhar, avisa na própria linha e "Tentar de novo" baixa outra vez e abre o diálogo', async () => {
      incomeApi()
      const loadIncomeDialog = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch dynamically imported module'))
      loadIncomeDialog.mockImplementation(realDialog)
      renderActions({ actions: ['reportIncome'], loadIncomeDialog })

      fireEvent.click(screen.getByRole('button', { name: 'Marcar como realizada' }))

      expect(await screen.findByText('Não foi possível abrir. Verifique a conexão e tente de novo.')).toBeTruthy()
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(actionButton('Marcar como realizada').hasAttribute('disabled')).toBe(false)

      fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }))

      expect(await screen.findByRole('dialog', { name: 'Valor recebido' }, SLOW_IMPORT)).toBeTruthy()
      // A primeira tentativa falhou e a segunda refez o download (o foco no botão pode pré-carregar mais vezes).
      expect(loadIncomeDialog.mock.calls.length).toBeGreaterThanOrEqual(2)
      expect(screen.queryByText('Não foi possível abrir. Verifique a conexão e tente de novo.')).toBeNull()
    }, 20000)

    it('ao fechar o diálogo, o foco volta ao botão que o abriu', async () => {
      incomeApi()
      renderActions({ actions: ['reportIncome'], loadIncomeDialog: realDialog })
      const button = actionButton('Marcar como realizada')

      fireEvent.click(button)
      const dialog = await screen.findByRole('dialog', { name: 'Valor recebido' }, SLOW_IMPORT)
      // Dentro do diálogo o foco está em outro lugar (o jsdom não move o foco como o navegador).
      const back = await within(dialog).findByRole('button', { name: 'Voltar' })
      back.focus()
      expect(document.activeElement).not.toBe(button)

      fireEvent.click(back)

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(document.activeElement).toBe(actionButton('Marcar como realizada'))
    }, 20000)

    it('passar o ponteiro ou focar no botão começa o download, e uma falha dele não vira erro solto', async () => {
      const loadIncomeDialog = vi.fn().mockRejectedValue(new TypeError('Failed to fetch'))
      renderActions({ actions: ['reportIncome'], loadIncomeDialog })
      const unhandled = vi.fn()
      process.on('unhandledRejection', unhandled)

      fireEvent.pointerEnter(screen.getByRole('button', { name: 'Marcar como realizada' }))
      screen.getByRole('button', { name: 'Marcar como realizada' }).focus()
      await new Promise((resolve) => setTimeout(resolve, 20))
      process.off('unhandledRejection', unhandled)

      expect(loadIncomeDialog).toHaveBeenCalled()
      expect(unhandled).not.toHaveBeenCalled()
      // Sem clicar, nenhum aviso: a falha só é dita na abertura.
      expect(screen.queryByText(/Não foi possível abrir/)).toBeNull()
    })
  })
})
