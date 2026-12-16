// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BookingSuccess } from './BookingSuccess.jsx'

afterEach(cleanup)

const appointment = {
  id: 'a1',
  status: 'REQUESTED',
  startsAt: '2026-11-25T17:00:00.000Z',
  endsAt: '2026-11-25T18:00:00.000Z',
  service: { id: 's-botox', name: 'Botox' },
  professional: { id: 'p1', name: 'Brunna Emanuelly' },
  canCancel: true,
  faceRegions: [],
  faceRegionsDeferred: false,
}

function renderSuccess(overrides = {}) {
  return render(
    <MemoryRouter>
      <BookingSuccess appointment={{ ...appointment, ...overrides }} onScheduleAnother={vi.fn()} />
    </MemoryRouter>,
  )
}

describe('BookingSuccess: regiões do pedido', () => {
  it('lista o nome de cada região escolhida, sem preço', () => {
    renderSuccess({
      faceRegions: [
        { key: 'testa', label: 'Testa' },
        { key: 'boca', label: 'Boca e lábios' },
      ],
    })

    const list = screen.getByRole('list')

    expect(screen.getByText('Regiões').closest('div').contains(list)).toBe(true)
    expect([...list.querySelectorAll('li')].map((item) => item.textContent)).toEqual([
      'Testa',
      'Boca e lábios',
    ])
    expect(document.body.textContent).not.toContain('R$')
  })

  it('quando a decisão fica para a consulta, diz isso no lugar da lista', () => {
    renderSuccess({ faceRegionsDeferred: true })

    expect(screen.getByText('A definir na consulta')).toBeTruthy()
    expect(screen.queryByRole('list')).toBeNull()
  })

  it('procedimento sem regiões não ganha a linha de regiões', () => {
    renderSuccess()

    expect(screen.queryByText('Regiões')).toBeNull()
    expect(screen.queryByText('A definir na consulta')).toBeNull()
  })

  it('o estado continua "solicitado" e nenhuma palavra de pagamento entra', () => {
    renderSuccess({ faceRegions: [{ key: 'testa', label: 'Testa' }] })

    expect(screen.getByText('Solicitado: aguardando confirmação da clínica.')).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/pag|cobran/i)
  })
})
