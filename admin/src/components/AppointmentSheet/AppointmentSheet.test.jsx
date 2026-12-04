// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { AppointmentSheet } from './AppointmentSheet.jsx'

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

afterEach(cleanup)

const appointment = (overrides = {}) => ({
  id: 'a1',
  status: 'REQUESTED',
  source: 'SITE',
  startsAt: '2026-11-24T12:00:00.000Z',
  endsAt: '2026-11-24T13:00:00.000Z',
  service: { id: 's1', name: 'Design de sorriso' },
  professional: { id: 'p1', name: 'Brunna Emanuelly' },
  patient: { type: 'ACCOUNT', name: 'Maria Silva', phone: '+5583988081231' },
  createdAt: '2026-11-23T21:40:00.000Z',
  createdBy: null,
  allowedActions: ['confirm', 'decline'],
  ...overrides,
})

function renderSheet(props = {}) {
  const handlers = { onClose: vi.fn(), onDone: vi.fn(), onConflict: vi.fn(), onRetry: vi.fn() }
  render(
    <AppointmentSheet status="ready" appointment={appointment()} staffRole="OWNER" {...handlers} {...props} />,
  )
  return handlers
}

describe('AppointmentSheet', () => {
  it('abre como folha com o nome do paciente no título', () => {
    renderSheet()

    expect(screen.getByRole('dialog', { name: 'Maria Silva' })).toBeTruthy()
  })

  it('mostra estado, data e hora por extenso, contato e os dados da consulta', () => {
    renderSheet()
    const dialog = screen.getByRole('dialog')

    expect(within(dialog).getByText('Aguardando confirmação')).toBeTruthy()
    expect(within(dialog).getByText('Terça-feira, 24 de novembro, 09:00 às 10:00')).toBeTruthy()
    expect(within(dialog).getByText('(83) 98808-1231')).toBeTruthy()
    expect(within(dialog).getByRole('link', { name: 'Ligar' }).getAttribute('href')).toBe('tel:+5583988081231')

    const terms = [...dialog.querySelectorAll('dt')].map((term) => term.textContent)
    expect(terms).toEqual(['Procedimento', 'Profissional', 'Origem', 'Recebido em'])
    expect(within(dialog).getByText('Design de sorriso')).toBeTruthy()
    expect(within(dialog).getByText('Brunna Emanuelly')).toBeTruthy()
    expect(within(dialog).getByText('Pedido do site')).toBeTruthy()
    expect(within(dialog).getByText('23/11, 18:40')).toBeTruthy()
  })

  it('consulta por fora: selo "Por fora" e quem registrou', () => {
    renderSheet({
      appointment: appointment({ source: 'OFFSITE', createdBy: { id: 's2', name: 'Maria Souza' }, patient: { type: 'GUEST', name: 'Joana', phone: '+5583911112222' } }),
    })

    expect(screen.getByText('Por fora')).toBeTruthy()
    expect(screen.getByText('Registrada por Maria Souza')).toBeTruthy()
  })

  it('só aparecem as ações permitidas', () => {
    renderSheet({ appointment: appointment({ allowedActions: ['confirm'] }) })

    expect(screen.getByRole('button', { name: 'Confirmar' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Recusar' })).toBeNull()
  })

  it('confirmada que já terminou aparece como "Sem resultado"', () => {
    renderSheet({
      appointment: appointment({ status: 'CONFIRMED', startsAt: '2020-01-01T12:00:00Z', endsAt: '2020-01-01T13:00:00Z' }),
    })

    expect(screen.getByText('Sem resultado')).toBeTruthy()
  })

  it.each(['COMPLETED', 'NO_SHOW'])(
    'recepção, consulta %s: "Marcou errado? Peça à proprietária."; a proprietária não vê isso',
    (status) => {
      renderSheet({ staffRole: 'RECEPTION', appointment: appointment({ status, allowedActions: [] }) })
      expect(screen.getByText('Marcou errado? Peça à proprietária.')).toBeTruthy()

      cleanup()
      renderSheet({ staffRole: 'OWNER', appointment: appointment({ status, allowedActions: ['reopen'] }) })
      expect(screen.queryByText('Marcou errado? Peça à proprietária.')).toBeNull()
    },
  )

  it('409: aviso no topo, anunciado e com o foco', () => {
    renderSheet({ notice: { tone: 'warning', text: 'Esta consulta foi atualizada por outra pessoa.' } })

    const notice = screen.getByRole('status')
    expect(notice.textContent).toContain('Esta consulta foi atualizada por outra pessoa.')
    expect(document.activeElement).toBe(notice)
  })

  it('carregando: esqueleto e texto para leitor de tela; "Fechar" continua', () => {
    renderSheet({ status: 'loading', appointment: null })

    expect(screen.getByText('Carregando a consulta')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Fechar' })).toBeTruthy()
  })

  it('erro: aviso, "Tentar novamente" e "Fechar"', () => {
    const { onRetry } = renderSheet({ status: 'error', appointment: null })

    expect(screen.getByRole('alert').textContent).toContain('Não foi possível carregar a consulta.')
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it('fechar avisa quem abriu', () => {
    const { onClose } = renderSheet()

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('nenhum valor em dinheiro aparece, nem se vier na consulta', () => {
    renderSheet({ appointment: { ...appointment(), amountCents: 987654, priceCents: 1000 } })

    expect(screen.getByRole('dialog').textContent).not.toMatch(/987654|9\.876|R\$/)
  })
})
