// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { useLazyDialog } from './useLazyDialog.js'

const Dialog = () => null
const pick = (module) => module.Dialog

describe('useLazyDialog', () => {
  it('baixa só quando pedido: "loading" enquanto baixa, depois o componente e "idle"', async () => {
    let release
    const loader = vi.fn(() => new Promise((resolve) => (release = () => resolve({ Dialog }))))
    const { result } = renderHook(() => useLazyDialog(loader, pick))

    expect(loader).not.toHaveBeenCalled()
    expect(result.current.status).toBe('idle')
    expect(result.current.Dialog).toBeNull()

    let opened
    act(() => {
      opened = result.current.load()
    })
    expect(result.current.status).toBe('loading')

    await act(async () => {
      release()
      expect(await opened).toBe(true)
    })

    expect(result.current.status).toBe('idle')
    expect(result.current.Dialog).toBe(Dialog)
  })

  it('se o download falha, fica "failed" e devolve false; chamar de novo refaz o download', async () => {
    const loader = vi.fn().mockRejectedValueOnce(new TypeError('Failed to fetch dynamically imported module'))
    loader.mockResolvedValue({ Dialog })
    const { result } = renderHook(() => useLazyDialog(loader, pick))

    await act(async () => {
      expect(await result.current.load()).toBe(false)
    })
    expect(result.current.status).toBe('failed')
    expect(result.current.Dialog).toBeNull()

    await act(async () => {
      expect(await result.current.load()).toBe(true)
    })

    expect(loader).toHaveBeenCalledTimes(2)
    expect(result.current.status).toBe('idle')
    expect(result.current.Dialog).toBe(Dialog)
  })

  it('preload só começa o download e engole a falha (a abertura é que avisa)', async () => {
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    const loader = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))
    const { result } = renderHook(() => useLazyDialog(loader, pick))

    act(() => result.current.preload())
    await new Promise((resolve) => setTimeout(resolve, 20))
    process.off('unhandledRejection', unhandled)

    expect(loader).toHaveBeenCalledTimes(1)
    expect(unhandled).not.toHaveBeenCalled()
    expect(result.current.status).toBe('idle')
  })

  it('se a tela saiu antes de o pacote chegar, não mexe no estado e devolve false', async () => {
    let release
    const loader = vi.fn(() => new Promise((resolve) => (release = () => resolve({ Dialog }))))
    const { result, unmount } = renderHook(() => useLazyDialog(loader, pick))

    let opened
    act(() => {
      opened = result.current.load()
    })
    unmount()
    release()

    expect(await opened).toBe(false)
  })
})
