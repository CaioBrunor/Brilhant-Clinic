// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { PendingCountContext } from '../../contexts/pendingCountContext.js'
import { PendingBadge } from './PendingBadge.jsx'

afterEach(cleanup)

const renderBadge = (count) =>
  render(
    <PendingCountContext value={{ count, announcement: '', refresh: async () => {} }}>
      <PendingBadge />
    </PendingCountContext>,
  )

describe('PendingBadge', () => {
  it('zero: não aparece (sem pílula)', () => {
    const { container } = renderBadge(0)

    expect(container.firstChild).toBeNull()
  })

  it('mostra o número e diz "3 pendências" para o leitor de tela', () => {
    renderBadge(3)

    expect(screen.getByText('3').getAttribute('aria-hidden')).toBe('true')
    expect(screen.getByText('3 pendências').classList.contains('visually-hidden')).toBe(true)
  })

  it('uma só: "1 pendência"', () => {
    renderBadge(1)

    expect(screen.getByText('1 pendência')).toBeTruthy()
  })

  it('acima de 99 mostra "99+", e o texto oculto traz o número exato', () => {
    renderBadge(130)

    expect(screen.getByText('99+')).toBeTruthy()
    expect(screen.getByText('130 pendências')).toBeTruthy()
  })
})
