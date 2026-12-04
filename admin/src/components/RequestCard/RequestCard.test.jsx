// @vitest-environment jsdom
import { cleanup, render, screen, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { appointment, stubDialog, unstubDialog } from '../../test/agenda.jsx'
import { RequestCard } from './RequestCard.jsx'

beforeAll(stubDialog)
afterAll(unstubDialog)
afterEach(cleanup)

function renderCard(group, data = appointment(), staffRole = 'OWNER') {
  const handlers = { onDone: vi.fn(), onConflict: vi.fn() }
  render(<RequestCard group={group} appointment={data} staffRole={staffRole} {...handlers} />)
  return handlers
}

describe('RequestCard', () => {
  it('é um <article> (não um botão): tudo está à vista e as ações são botões dentro dele', () => {
    renderCard('requested')

    const card = screen.getByRole('article')
    expect(within(card).getByText('ter., 24 de nov. · 18:00–19:00')).toBeTruthy()
    expect(within(card).getByText('Maria Silva')).toBeTruthy()
    expect(within(card).getByText('(83) 98808-1231')).toBeTruthy()
    expect(within(card).getByText('Design de sorriso')).toBeTruthy()
    expect(within(card).getByText('Aguardando confirmação')).toBeTruthy()
    expect(within(card).getByText('Pedido feito em 23/11, 18:40')).toBeTruthy()
    expect(within(card).getByRole('link', { name: 'Ligar' }).getAttribute('href')).toBe('tel:+5583988081231')
    expect(within(card).getByRole('link', { name: 'WhatsApp (abre em nova aba)' }).getAttribute('href')).toBe('https://wa.me/5583988081231')
  })

  it('pedidos do site: Confirmar e Recusar', () => {
    renderCard('requested', appointment({ allowedActions: ['confirm', 'decline', 'cancel'] }))

    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Confirmar', 'Recusar'])
  })

  it('aguardando aprovação, para a proprietária: Aprovar e Reprovar, quem registrou e "Registro feito em"', () => {
    renderCard(
      'pendingApproval',
      appointment({ status: 'PENDING_APPROVAL', source: 'OFFSITE', createdBy: { id: 's2', name: 'Maria Souza' }, allowedActions: ['approve', 'reject'] }),
    )

    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Aprovar', 'Reprovar'])
    expect(screen.getByText('Registrada por Maria Souza')).toBeTruthy()
    expect(screen.getByText('Registro feito em 23/11, 18:40')).toBeTruthy()
    expect(screen.getByText('Aguardando aprovação')).toBeTruthy()
  })

  it('enviados para aprovação, para a recepção: só Retirar (e só se a API permitiu)', () => {
    renderCard('pendingApproval', appointment({ status: 'PENDING_APPROVAL', source: 'OFFSITE', allowedActions: ['withdraw'] }), 'RECEPTION')
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Retirar'])

    cleanup()
    renderCard('pendingApproval', appointment({ status: 'PENDING_APPROVAL', source: 'OFFSITE', allowedActions: [] }), 'RECEPTION')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('sem resultado: chip "Sem resultado" e Compareceu / Faltou (recepção)', () => {
    renderCard(
      'awaitingOutcome',
      appointment({ status: 'CONFIRMED', startsAt: '2020-01-01T12:00:00Z', endsAt: '2020-01-01T13:00:00Z', allowedActions: ['complete', 'noShow'] }),
      'RECEPTION',
    )

    expect(screen.getByText('Sem resultado')).toBeTruthy()
    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Compareceu', 'Faltou'])
    expect(screen.queryByText(/Pedido feito em/)).toBeNull()
  })

  it('ações de outro grupo (cancelar) não aparecem no cartão', () => {
    renderCard('awaitingOutcome', appointment({ status: 'CONFIRMED', allowedActions: ['complete', 'cancel', 'reopen'] }))

    expect(screen.getAllByRole('button').map((button) => button.textContent)).toEqual(['Marcar como realizada'])
  })
})
