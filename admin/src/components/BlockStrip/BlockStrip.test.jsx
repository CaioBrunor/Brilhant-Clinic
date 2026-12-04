// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { BlockStrip } from './BlockStrip.jsx'

afterEach(cleanup)

describe('BlockStrip', () => {
  it('dia inteiro: ícone, texto e motivo (a listra sozinha não diz "indisponível")', () => {
    render(
      <BlockStrip
        block={{ id: 'k', startsAt: '2026-11-24T03:00:00Z', endsAt: '2026-11-25T03:00:00Z', allDay: true, reason: 'Feriado' }}
      />,
    )

    expect(screen.getByText('Dia inteiro bloqueado')).toBeTruthy()
    expect(screen.getByText('Feriado')).toBeTruthy()
    expect(document.querySelector('svg').getAttribute('aria-hidden')).toBe('true')
  })

  it('período: "Bloqueado das 12:00 às 14:00" no fuso da clínica', () => {
    render(
      <BlockStrip
        block={{ id: 'k', startsAt: '2026-11-24T15:00:00Z', endsAt: '2026-11-24T17:00:00Z', allDay: false, reason: null }}
      />,
    )

    expect(screen.getByText('Bloqueado das 12:00 às 14:00')).toBeTruthy()
  })

  it('o motivo é texto: HTML digitado não vira marcação', () => {
    render(
      <BlockStrip
        block={{ id: 'k', startsAt: '2026-11-24T15:00:00Z', endsAt: '2026-11-24T17:00:00Z', allDay: false, reason: '<img src=x onerror=alert(1)>' }}
      />,
    )

    expect(document.querySelector('img')).toBeNull()
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeTruthy()
  })
})
