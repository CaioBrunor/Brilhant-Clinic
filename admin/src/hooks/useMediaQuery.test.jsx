// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useMediaQuery } from './useMediaQuery.js'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** matchMedia de mentira, com um valor que o teste troca e avisa. */
function stubMatchMedia(initial) {
  const state = { matches: initial, listeners: new Set() }
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return state.matches
    },
    addEventListener: (_type, listener) => state.listeners.add(listener),
    removeEventListener: (_type, listener) => state.listeners.delete(listener),
  }))

  return {
    state,
    change(matches) {
      state.matches = matches
      state.listeners.forEach((listener) => listener())
    },
  }
}

describe('useMediaQuery', () => {
  it('devolve o valor atual da media query', () => {
    stubMatchMedia(true)

    const { result } = renderHook(() => useMediaQuery('(min-width: 64rem)'))

    expect(result.current).toBe(true)
  })

  it('acompanha a mudança com a página aberta e para de ouvir ao desmontar', () => {
    const media = stubMatchMedia(false)
    const { result, unmount } = renderHook(() => useMediaQuery('(min-width: 64rem)'))
    expect(result.current).toBe(false)

    act(() => media.change(true))
    expect(result.current).toBe(true)

    unmount()
    expect(media.state.listeners.size).toBe(0)
  })

  it('sem matchMedia, devolve o valor padrão pedido', () => {
    vi.stubGlobal('matchMedia', undefined)

    expect(renderHook(() => useMediaQuery('(min-width: 64rem)', true)).result.current).toBe(true)
    expect(renderHook(() => useMediaQuery('(min-width: 64rem)')).result.current).toBe(false)
  })
})
