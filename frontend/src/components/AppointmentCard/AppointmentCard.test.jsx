// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AppointmentCard } from './AppointmentCard.jsx'

afterEach(cleanup)

function appointment(status) {
  return {
    id: 'a1',
    status,
    startsAt: '2026-11-25T17:00:00.000Z',
    endsAt: '2026-11-25T18:00:00.000Z',
    canCancel: false,
    service: { id: 's1', name: 'Botox' },
    professional: { id: 'p1', name: 'Brunna Emanuelly' },
  }
}

function statusLine() {
  return document.querySelector('.appointment-card__status')
}

describe('AppointmentCard: estados da fase 4', () => {
  it.each([
    ['REQUESTED', 'Solicitado: aguardando confirmação da clínica'],
    ['CONFIRMED', 'Confirmado'],
    ['CANCELLED', 'Cancelado'],
    ['COMPLETED', 'Realizado'],
    ['NO_SHOW', 'Não compareceu'],
    ['DECLINED', 'Não confirmado pela clínica'],
    ['PENDING_APPROVAL', 'Em análise pela clínica'],
  ])('%s é dito em texto: "%s"', (status, label) => {
    render(<AppointmentCard appointment={appointment(status)} />)

    expect(statusLine().textContent).toBe(label)
    expect(document.querySelector('.appointment-card').getAttribute('data-status')).toBe(status)
  })

  it.each([
    ['NO_SHOW', 'lucide-user-x'],
    ['DECLINED', 'lucide-circle-slash'],
    ['PENDING_APPROVAL', 'lucide-clock'],
  ])('%s leva um ícone próprio ao lado do texto', (status, iconClass) => {
    render(<AppointmentCard appointment={appointment(status)} />)

    const icon = statusLine().querySelector('svg')
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.classList.contains(iconClass)).toBe(true)
  })

  it('o estado "não confirmado" orienta a falar com a clínica pelo WhatsApp', () => {
    render(<AppointmentCard appointment={appointment('DECLINED')} />)

    expect(
      screen.getByText('Fale com a clínica pelo WhatsApp para escolher outro horário.'),
    ).toBeTruthy()
    expect(screen.getByRole('link', { name: /Falar com a clínica/ }).getAttribute('href')).toMatch(
      /^https:\/\/wa\.me\/5583988081231\?text=/,
    )
  })

  it.each(['NO_SHOW', 'CONFIRMED', 'COMPLETED', 'CANCELLED'])(
    '%s não mostra a orientação do pedido não confirmado',
    (status) => {
      render(<AppointmentCard appointment={appointment(status)} />)

      expect(screen.queryByText(/escolher outro horário/)).toBeNull()
    },
  )
})

describe('AppointmentCard: regiões do rosto', () => {
  const withRegions = (extra) => ({ ...appointment('REQUESTED'), ...extra })

  it('lista só os nomes das regiões pedidas, sem preço', () => {
    render(
      <AppointmentCard
        appointment={withRegions({
          faceRegions: [
            { key: 'testa', label: 'Testa' },
            { key: 'boca', label: 'Boca e lábios' },
          ],
          faceRegionsDeferred: false,
        })}
      />,
    )

    expect(screen.getByText('Regiões: Testa, Boca e lábios')).toBeTruthy()
    expect(document.body.textContent).not.toContain('R$')
  })

  it('diz que as regiões ficam para a consulta quando a paciente preferiu decidir lá', () => {
    render(<AppointmentCard appointment={withRegions({ faceRegions: [], faceRegionsDeferred: true })} />)

    expect(screen.getByText('Regiões: a definir na consulta')).toBeTruthy()
  })

  it('pedidos antigos, sem regiões, não mostram a linha', () => {
    render(<AppointmentCard appointment={appointment('REQUESTED')} />)

    expect(screen.queryByText(/^Regiões:/)).toBeNull()
  })

  it('a linha também aparece no histórico (cartão só de leitura)', () => {
    render(
      <AppointmentCard
        flat
        appointment={withRegions({
          status: 'COMPLETED',
          faceRegions: [{ key: 'testa', label: 'Testa' }],
          faceRegionsDeferred: false,
        })}
      />,
    )

    expect(screen.getByText('Regiões: Testa')).toBeTruthy()
  })
})
