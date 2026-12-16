// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { KindChip } from './KindChip.jsx'

afterEach(cleanup)

describe('KindChip', () => {
  it('ganho', () => {
    render(<KindChip kind="INCOME" />)

    expect(screen.getByText('Ganho')).toBeTruthy()
  })

  it('gasto fixo: o texto e a borda tracejada de gasto', () => {
    render(<KindChip kind="EXPENSE" recurring />)

    expect(screen.getByText('Gasto fixo').closest('.kind-chip').getAttribute('data-kind')).toBe('EXPENSE')
  })

  it('gasto variável é o gasto de hoje, sem recorrência', () => {
    render(<KindChip kind="EXPENSE" />)

    expect(screen.getByText('Gasto variável')).toBeTruthy()
    expect(screen.queryByText('Gasto fixo')).toBeNull()
  })

  it('fixo e variável se distinguem por ícone diferente, não só pelo texto', () => {
    const { container, rerender } = render(<KindChip kind="EXPENSE" recurring />)
    const fixed = container.querySelector('svg').getAttribute('class')

    rerender(<KindChip kind="EXPENSE" />)

    expect(container.querySelector('svg').getAttribute('class')).not.toBe(fixed)
  })
})
