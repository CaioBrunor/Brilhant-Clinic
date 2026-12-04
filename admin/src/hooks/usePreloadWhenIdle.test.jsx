// @vitest-environment jsdom
import { cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { resetPreloaded, usePreloadWhenIdle } from './usePreloadWhenIdle.js'

beforeEach(() => {
  resetPreloaded()
  // O navegador ocioso: o callback roda no próximo ciclo.
  vi.stubGlobal('requestIdleCallback', (callback) => setTimeout(callback, 0))
  vi.stubGlobal('cancelIdleCallback', (handle) => clearTimeout(handle))
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const idle = () => new Promise((resolve) => setTimeout(resolve, 20))
const loaderThatWorks = () => vi.fn(() => Promise.resolve({}))

describe('usePreloadWhenIdle', () => {
  it('só baixa depois de a tela estar pronta, e uma vez só', async () => {
    const loader = loaderThatWorks()
    const loaders = [loader]
    const { rerender } = renderHook((props) => usePreloadWhenIdle(loaders, props), {
      initialProps: { enabled: true, ready: false },
    })

    await idle()
    expect(loader).not.toHaveBeenCalled()

    rerender({ enabled: true, ready: true })
    await idle()
    expect(loader).toHaveBeenCalledTimes(1)

    // Trocar de dia ou de mês refaz a tela (ready volta a false e a true): o pacote não é pedido de novo.
    rerender({ enabled: true, ready: false })
    rerender({ enabled: true, ready: true })
    await idle()
    expect(loader).toHaveBeenCalledTimes(1)
  })

  it('quem não pode usar o pacote (a recepção) não baixa nada', async () => {
    const loader = loaderThatWorks()
    renderHook(() => usePreloadWhenIdle([loader], { enabled: false, ready: true }))

    await idle()

    expect(loader).not.toHaveBeenCalled()
  })

  it('com a economia de dados ligada, não baixa', async () => {
    vi.stubGlobal('navigator', { ...navigator, connection: { saveData: true } })
    const loader = loaderThatWorks()
    renderHook(() => usePreloadWhenIdle([loader], { enabled: true, ready: true }))

    await idle()

    expect(loader).not.toHaveBeenCalled()
  })

  it('espera o navegador ficar ocioso: nada é baixado antes do requestIdleCallback rodar', async () => {
    let runIdle
    vi.stubGlobal('requestIdleCallback', (callback) => {
      runIdle = callback
      return 1
    })
    const loader = loaderThatWorks()
    renderHook(() => usePreloadWhenIdle([loader], { enabled: true, ready: true }))

    await idle()
    expect(loader).not.toHaveBeenCalled()

    runIdle()
    expect(loader).toHaveBeenCalledTimes(1)
  })

  it('sem requestIdleCallback usa um temporizador, e cancela se a tela sair antes', () => {
    vi.useFakeTimers()
    vi.stubGlobal('requestIdleCallback', undefined)
    const loader = loaderThatWorks()
    const { unmount } = renderHook(() => usePreloadWhenIdle([loader], { enabled: true, ready: true }))

    vi.advanceTimersByTime(1000)
    expect(loader).not.toHaveBeenCalled()
    unmount()
    vi.advanceTimersByTime(5000)

    expect(loader).not.toHaveBeenCalled()
  })

  it('sem requestIdleCallback, o temporizador baixa o pacote depois de 1,5 s', () => {
    vi.useFakeTimers()
    vi.stubGlobal('requestIdleCallback', undefined)
    const loader = loaderThatWorks()
    renderHook(() => usePreloadWhenIdle([loader], { enabled: true, ready: true }))

    vi.advanceTimersByTime(1500)

    expect(loader).toHaveBeenCalledTimes(1)
  })

  it('falha do download antecipado não vira erro solto', async () => {
    const unhandled = vi.fn()
    process.on('unhandledRejection', unhandled)
    const loader = vi.fn(() => Promise.reject(new TypeError('Failed to fetch')))
    renderHook(() => usePreloadWhenIdle([loader], { enabled: true, ready: true }))

    await idle()
    process.off('unhandledRejection', unhandled)

    expect(loader).toHaveBeenCalledTimes(1)
    expect(unhandled).not.toHaveBeenCalled()
  })
})
