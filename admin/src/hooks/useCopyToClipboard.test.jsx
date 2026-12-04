// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useCopyToClipboard } from './useCopyToClipboard.js'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('useCopyToClipboard', () => {
  it('copia o texto e passa a "copied"', async () => {
    const writeText = vi.fn().mockResolvedValue()
    vi.stubGlobal('navigator', { clipboard: { writeText } })
    const { result } = renderHook(() => useCopyToClipboard())

    await act(() => result.current.copy('ABCD EFGH'))

    expect(writeText).toHaveBeenCalledWith('ABCD EFGH')
    expect(result.current.status).toBe('copied')
  })

  it('sem permissão ou sem suporte, passa a "failed" (a tela diz para copiar à mão)', async () => {
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockRejectedValue(new Error('negado')) } })
    const { result } = renderHook(() => useCopyToClipboard())

    await act(() => result.current.copy('x'))

    expect(result.current.status).toBe('failed')

    vi.stubGlobal('navigator', {})
    await act(() => result.current.copy('x'))

    expect(result.current.status).toBe('failed')
  })

  it('com `resetAfter`, volta a "idle" depois desse tempo (o rótulo "Link copiado" some sozinho)', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockResolvedValue() } })
    const { result } = renderHook(() => useCopyToClipboard({ resetAfter: 4000 }))

    await act(() => result.current.copy('x'))
    expect(result.current.status).toBe('copied')

    act(() => vi.advanceTimersByTime(3999))
    expect(result.current.status).toBe('copied')

    act(() => vi.advanceTimersByTime(1))
    expect(result.current.status).toBe('idle')
    vi.useRealTimers()
  })

  it('sem `resetAfter`, o resultado fica', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn().mockResolvedValue() } })
    const { result } = renderHook(() => useCopyToClipboard())

    await act(() => result.current.copy('x'))
    act(() => vi.advanceTimersByTime(60_000))

    expect(result.current.status).toBe('copied')
    vi.useRealTimers()
  })

  it('começa parado', () => {
    expect(renderHook(() => useCopyToClipboard()).result.current.status).toBe('idle')
  })
})
