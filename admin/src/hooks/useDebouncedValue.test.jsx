// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDebouncedValue } from './useDebouncedValue.js'

beforeEach(() => vi.useFakeTimers())

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('useDebouncedValue', () => {
  it('começa com o valor e só o troca depois da pausa', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 400), { initialProps: { value: 'a' } })

    rerender({ value: 'b' })
    expect(result.current).toBe('a')

    act(() => vi.advanceTimersByTime(399))
    expect(result.current).toBe('a')

    act(() => vi.advanceTimersByTime(1))
    expect(result.current).toBe('b')
  })

  it('cada nova mudança reinicia a espera', () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 400), { initialProps: { value: '1' } })

    rerender({ value: '12' })
    act(() => vi.advanceTimersByTime(300))
    rerender({ value: '123' })
    act(() => vi.advanceTimersByTime(300))
    expect(result.current).toBe('1')

    act(() => vi.advanceTimersByTime(100))
    expect(result.current).toBe('123')
  })
})
