// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AppointmentRow } from './AppointmentRow.jsx'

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
  createdAt: null,
  createdBy: null,
  allowedActions: [],
  ...overrides,
})

function renderRow(data = appointment(), onOpen = () => {}) {
  render(
    <ul>
      <AppointmentRow appointment={data} onOpen={onOpen} />
    </ul>,
  )
}

describe('AppointmentRow', () => {
  it('é um único botão cujo nome acessível começa pelo texto visível e termina em "Abrir detalhes"', () => {
    renderRow()

    const button = screen.getByRole('button', { name: /^09:00–10:00.*Maria Silva.*Design de sorriso\. Abrir detalhes$/ })
    expect(button.hasAttribute('aria-label')).toBe(false)
  })

  it('mostra hora, chip de estado, nome, telefone formatado e procedimento; o telefone não é link', () => {
    renderRow()

    expect(screen.getByText('09:00–10:00')).toBeTruthy()
    expect(screen.getByText('Aguardando confirmação')).toBeTruthy()
    expect(screen.getByText('Maria Silva')).toBeTruthy()
    expect(screen.getByText('(83) 98808-1231 · Design de sorriso')).toBeTruthy()
    expect(screen.queryByRole('link')).toBeNull()
  })

  it('consulta por fora leva o selo, que entra no nome acessível', () => {
    renderRow(appointment({ source: 'OFFSITE' }))

    expect(screen.getByText('Por fora')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Por fora\. Abrir detalhes$/ })).toBeTruthy()
  })

  it('o que precisa de ação ganha o filete âmbar; o que já foi resolvido, não', () => {
    renderRow(appointment({ status: 'REQUESTED' }))
    expect(document.querySelector('.appointment-row').getAttribute('data-attention')).toBe('true')

    cleanup()
    renderRow(appointment({ status: 'CANCELLED' }))
    expect(document.querySelector('.appointment-row').getAttribute('data-attention')).toBeNull()
  })

  it('clicar abre o detalhe daquela consulta', () => {
    const onOpen = vi.fn()
    const data = appointment()
    renderRow(data, onOpen)

    fireEvent.click(screen.getByRole('button'))

    expect(onOpen).toHaveBeenCalledWith(data)
  })

  it('confirmada que já terminou aparece como "Sem resultado"', () => {
    renderRow(appointment({ status: 'CONFIRMED', startsAt: '2020-01-01T12:00:00Z', endsAt: '2020-01-01T13:00:00Z' }))

    expect(screen.getByText('Sem resultado')).toBeTruthy()
    expect(document.querySelector('.appointment-row').getAttribute('data-attention')).toBe('true')
  })
})
