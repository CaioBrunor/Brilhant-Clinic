// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { apiError, json, stubApi } from '../../test/api.js'
import { ActionDialog } from './ActionDialog.jsx'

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

const appointment = {
  id: 'a1',
  status: 'REQUESTED',
  source: 'SITE',
  startsAt: '2026-11-24T12:00:00.000Z',
  endsAt: '2026-11-24T13:00:00.000Z',
  service: { id: 's1', name: 'Botox' },
  professional: { id: 'p1', name: 'Brunna Emanuelly' },
  patient: { type: 'ACCOUNT', name: 'Maria Silva', phone: '+5583988081231' },
  createdAt: '2026-11-23T21:40:00.000Z',
  createdBy: null,
  allowedActions: ['confirm', 'decline'],
}
const wire = { ...appointment, status: 'CONFIRMED' }
const CONFIRM = 'POST /api/admin/appointments/a1/confirm'

function renderDialog({ action = 'confirm', role = 'OWNER', routes = {} } = {}) {
  const api = stubApi(routes)
  const handlers = { onDone: vi.fn(), onConflict: vi.fn(), onClose: vi.fn() }
  render(<ActionDialog action={action} appointment={appointment} staffRole={role} {...handlers} />)
  return { api, ...handlers }
}

describe('ActionDialog', () => {
  it('mostra o título e o texto com o nome e o horário', () => {
    renderDialog()

    expect(screen.getByRole('dialog', { name: 'Confirmar este pedido?' })).toBeTruthy()
    expect(
      screen.getByText('Confirmar o pedido de Maria Silva para ter., 24 de nov., às 09:00? O paciente passa a ver "Confirmado" em Minha agenda.'),
    ).toBeTruthy()
  })

  it('confirmar chama a API e devolve a consulta atualizada', async () => {
    const { api, onDone } = renderDialog({ routes: { [CONFIRM]: () => json({ data: { appointment: wire } }) } })

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }))

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
    expect(onDone.mock.calls[0][0].status).toBe('CONFIRMED')
    expect(api.callsTo(CONFIRM)).toHaveLength(1)
  })

  it('409 (outra pessoa mudou antes): avisa quem chamou para recarregar, sem erro dentro do diálogo', async () => {
    const { onConflict, onDone } = renderDialog({ routes: { [CONFIRM]: () => apiError(409, 'INVALID_TRANSITION') } })

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }))

    await waitFor(() => expect(onConflict).toHaveBeenCalledTimes(1))
    expect(onDone).not.toHaveBeenCalled()
  })

  it('404 (a consulta sumiu) também recarrega', async () => {
    const { onConflict } = renderDialog({ routes: { [CONFIRM]: () => apiError(404, 'NOT_FOUND') } })

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }))

    await waitFor(() => expect(onConflict).toHaveBeenCalledTimes(1))
  })

  it('OUTCOME_TOO_EARLY: explica que a consulta ainda não começou, no diálogo', async () => {
    const { onConflict } = renderDialog({
      action: 'complete',
      routes: { 'POST /api/admin/appointments/a1/complete': () => apiError(409, 'OUTCOME_TOO_EARLY') },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Marcar como realizada' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Ainda não dá para marcar o resultado: a consulta ainda não começou.',
    )
    expect(onConflict).not.toHaveBeenCalled()
  })

  it('403: "Você não tem permissão para esta ação." e o diálogo continua aberto', async () => {
    const { onClose } = renderDialog({ routes: { [CONFIRM]: () => apiError(403, 'FORBIDDEN') } })

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Você não tem permissão para esta ação.')
    expect(onClose).not.toHaveBeenCalled()
  })

  it('sem rede: o erro aparece dentro do diálogo, que continua aberto, e dá para tentar de novo', async () => {
    let up = false
    const { onDone } = renderDialog({
      routes: {
        [CONFIRM]: () => {
          if (!up) {
            throw new TypeError('Failed to fetch')
          }
          return json({ data: { appointment: wire } })
        },
      },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }))
    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível falar com o servidor')

    up = true
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }))

    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1))
  })

  it('sem conexão, o botão que grava fica desabilitado e nada é enviado', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    const { api } = renderDialog()

    const confirm = screen.getByRole('button', { name: 'Confirmar pedido' })
    expect(confirm.hasAttribute('disabled')).toBe(true)
    fireEvent.click(confirm)

    expect(api.fetchMock).not.toHaveBeenCalled()
  })

  it('ação difícil (recusar): "Voltar" é o principal e o texto avisa que não se desfaz', () => {
    renderDialog({ action: 'decline' })

    expect(screen.getByRole('button', { name: 'Voltar' }).classList.contains('button--primary')).toBe(true)
    expect(screen.getByText(/Isto não pode ser desfeito/)).toBeTruthy()
  })
})
