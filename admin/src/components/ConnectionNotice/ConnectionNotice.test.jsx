// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConnectionNotice } from './ConnectionNotice.jsx'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

function setConnection(online) {
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(online)
  act(() => {
    window.dispatchEvent(new Event(online ? 'online' : 'offline'))
  })
}

describe('ConnectionNotice', () => {
  it('com conexão, a região de status existe, mas está vazia', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true)
    render(<ConnectionNotice />)

    expect(screen.getByRole('status').textContent).toBe('')
  })

  it('sem conexão, avisa que as ações que gravam ficam desativadas', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true)
    render(<ConnectionNotice />)

    setConnection(false)

    expect(screen.getByRole('status').textContent).toBe(
      'Sem conexão. Confirmar, recusar e registrar ficam desativados até a conexão voltar.',
    )
    expect(screen.getByRole('status').querySelector('svg').getAttribute('aria-hidden')).toBe('true')
  })

  it('quando volta, diz "Conexão restabelecida." e some em 6 segundos', () => {
    vi.useFakeTimers()
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    render(<ConnectionNotice />)

    setConnection(true)
    expect(screen.getByRole('status').textContent).toBe('Conexão restabelecida.')

    act(() => vi.advanceTimersByTime(5999))
    expect(screen.getByRole('status').textContent).toBe('Conexão restabelecida.')

    act(() => vi.advanceTimersByTime(1))
    expect(screen.getByRole('status').textContent).toBe('')
  })
})
