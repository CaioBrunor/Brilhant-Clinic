// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { usePrefersReducedMotion } from './usePrefersReducedMotion.js'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function stubMatchMedia(matches) {
  const listeners = new Set()
  const query = {
    matches,
    addEventListener: (_type, listener) => listeners.add(listener),
    removeEventListener: (_type, listener) => listeners.delete(listener),
  }
  vi.stubGlobal('matchMedia', () => query)

  return {
    change(nextMatches) {
      query.matches = nextMatches
      listeners.forEach((listener) => listener())
    },
    listenerCount: () => listeners.size,
  }
}

describe('usePrefersReducedMotion', () => {
  it('devolve o valor inicial da preferência do sistema', () => {
    stubMatchMedia(true)

    expect(renderHook(() => usePrefersReducedMotion()).result.current).toBe(true)
  })

  it('atualiza quando a preferência muda e solta o ouvinte ao desmontar', () => {
    const media = stubMatchMedia(false)
    const { result, unmount } = renderHook(() => usePrefersReducedMotion())

    expect(result.current).toBe(false)

    act(() => media.change(true))
    expect(result.current).toBe(true)

    unmount()
    expect(media.listenerCount()).toBe(0)
  })

  it('devolve false quando não existe matchMedia', () => {
    vi.stubGlobal('matchMedia', undefined)

    expect(renderHook(() => usePrefersReducedMotion()).result.current).toBe(false)
  })
})
