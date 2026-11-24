// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useOnlineStatus } from './useOnlineStatus.js'

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function setOnLine(value) {
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(value)
}

function emit(type, value) {
  setOnLine(value)
  act(() => {
    window.dispatchEvent(new Event(type))
  })
}

describe('useOnlineStatus', () => {
  it('começa com o estado informado pelo navegador', () => {
    setOnLine(false)

    expect(renderHook(() => useOnlineStatus()).result.current).toBe(false)
  })

  it('acompanha a perda e o retorno da conexão', () => {
    setOnLine(true)
    const { result } = renderHook(() => useOnlineStatus())

    emit('offline', false)
    expect(result.current).toBe(false)

    emit('online', true)
    expect(result.current).toBe(true)
  })

  it('solta os ouvintes ao desmontar', () => {
    setOnLine(true)
    const remove = vi.spyOn(window, 'removeEventListener')
    const { unmount } = renderHook(() => useOnlineStatus())

    unmount()

    expect(remove.mock.calls.map(([type]) => type)).toEqual(
      expect.arrayContaining(['online', 'offline']),
    )
  })
})
