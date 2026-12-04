// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { StatusChip } from './StatusChip.jsx'

afterEach(cleanup)

const LABELS = [
  ['REQUESTED', 'Aguardando confirmação', 'lucide-clock'],
  ['PENDING_APPROVAL', 'Aguardando aprovação', 'lucide-hourglass'],
  ['CONFIRMED', 'Confirmada', 'lucide-circle-check'],
  ['COMPLETED', 'Realizada', 'lucide-check-check'],
  ['NO_SHOW', 'Faltou', 'lucide-user-x'],
  ['CANCELLED', 'Cancelada', 'lucide-circle-x'],
  ['DECLINED', 'Recusada', 'lucide-circle-slash'],
]

describe('StatusChip', () => {
  it.each(LABELS)('%s: texto "%s" e ícone próprio (a cor nunca vai sozinha)', (status, label, icon) => {
    render(<StatusChip status={status} />)

    const chip = screen.getByText(label).closest('.status-chip')
    expect(chip.getAttribute('data-status')).toBe(status)
    const svg = chip.querySelector('svg')
    expect(svg.getAttribute('aria-hidden')).toBe('true')
    expect(svg.classList.contains(icon)).toBe(true)
  })

  it('os pares que só diferem pela cor têm ícone e texto diferentes', () => {
    const iconOf = (status) => {
      cleanup()
      render(<StatusChip status={status} />)
      return document.querySelector('svg').getAttribute('class')
    }

    expect(iconOf('REQUESTED')).not.toBe(iconOf('PENDING_APPROVAL'))
    expect(iconOf('CANCELLED')).not.toBe(iconOf('DECLINED'))
  })

  it('"sem resultado" é uma consulta confirmada que já terminou, com ícone de pergunta', () => {
    render(<StatusChip status="CONFIRMED" awaitingOutcome />)

    expect(screen.getByText('Sem resultado')).toBeTruthy()
    expect(screen.queryByText('Confirmada')).toBeNull()
    expect(document.querySelector('svg').classList.contains('lucide-circle-question-mark')).toBe(true)
  })

  it('um estado desconhecido aparece em texto, sem quebrar', () => {
    render(<StatusChip status="OUTRO" />)

    expect(screen.getByText('OUTRO')).toBeTruthy()
  })
})
