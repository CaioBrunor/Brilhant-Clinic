// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useConnectionNotice } from './useConnectionNotice.js'

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function setConnection(online) {
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(online)
  act(() => {
    window.dispatchEvent(new Event(online ? 'online' : 'offline'))
  })
}

describe('useConnectionNotice', () => {
  it('não mostra nada enquanto a conexão está normal', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true)

    expect(renderHook(() => useConnectionNotice()).result.current).toBeNull()
  })

  it('avisa que está offline quando a página abre sem conexão', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)

    expect(renderHook(() => useConnectionNotice()).result.current).toBe('offline')
  })

  it('avisa a perda e, ao voltar, o restabelecimento por tempo limitado', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true)
    const { result } = renderHook(() => useConnectionNotice({ restoredDuration: 3000 }))

    setConnection(false)
    expect(result.current).toBe('offline')

    setConnection(true)
    expect(result.current).toBe('restored')

    act(() => vi.advanceTimersByTime(2999))
    expect(result.current).toBe('restored')

    act(() => vi.advanceTimersByTime(1))
    expect(result.current).toBeNull()
  })

  it('volta a "offline" se a conexão cair de novo durante o aviso de restabelecimento', () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    const { result } = renderHook(() => useConnectionNotice({ restoredDuration: 3000 }))

    setConnection(true)
    setConnection(false)
    expect(result.current).toBe('offline')

    act(() => vi.advanceTimersByTime(5000))
    expect(result.current).toBe('offline')
  })
})
