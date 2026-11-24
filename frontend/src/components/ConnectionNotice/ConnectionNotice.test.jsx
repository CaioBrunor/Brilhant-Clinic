// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { pwaContent } from '../../content/pwa.js'
import { ConnectionNotice } from './ConnectionNotice.jsx'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function setConnection(online) {
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(online)
  act(() => {
    window.dispatchEvent(new Event(online ? 'online' : 'offline'))
  })
}

describe('ConnectionNotice', () => {
  it('mantém uma região de status vazia enquanto há conexão', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true)
    render(<ConnectionNotice />)

    const region = screen.getByRole('status')
    expect(region.textContent).toBe('')
    expect(region.getAttribute('aria-live')).toBe('polite')
  })

  it('informa a perda de conexão e que agendar exige internet', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true)
    render(<ConnectionNotice />)

    setConnection(false)

    const region = screen.getByRole('status')
    expect(region.textContent).toContain(pwaContent.offline.title)
    expect(region.textContent).toContain(pwaContent.offline.message)
    expect(pwaContent.offline.message).toMatch(/agendar/i)
  })

  it('informa o restabelecimento da conexão', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    render(<ConnectionNotice />)

    setConnection(true)

    expect(screen.getByRole('status').textContent).toContain(pwaContent.restored.title)
  })
})
