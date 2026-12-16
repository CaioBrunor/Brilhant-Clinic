// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useApiResource } from './useApiResource.js'

afterEach(cleanup)

describe('useApiResource', () => {
  it('carrega o dado: loading, depois ready', async () => {
    const loader = vi.fn().mockResolvedValue({ n: 1 })
    const { result } = renderHook(() => useApiResource(loader, 'a'))

    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data).toEqual({ n: 1 })
  })

  it('falha: status "error" com o erro', async () => {
    const error = Object.assign(new Error('x'), { code: 'NETWORK_ERROR' })
    const { result } = renderHook(() => useApiResource(() => Promise.reject(error), 'a'))

    await waitFor(() => expect(result.current.status).toBe('error'))
    expect(result.current.error).toBe(error)
    expect(result.current.data).toBeNull()
  })

  it('trocar a chave descarta o dado anterior na mesma renderização (nunca mostra dado de outro pedido)', async () => {
    const loader = vi.fn((signal, key) => Promise.resolve(key))
    const { result, rerender } = renderHook(({ key }) => useApiResource((signal) => loader(signal, key), key), {
      initialProps: { key: 'a' },
    })
    await waitFor(() => expect(result.current.data).toBe('a'))

    rerender({ key: 'b' })

    expect(result.current.status).toBe('loading')
    expect(result.current.data).toBeNull()
    await waitFor(() => expect(result.current.data).toBe('b'))
  })

  it('cancela a chamada anterior ao trocar a chave', async () => {
    const signals = []
    const { rerender } = renderHook(
      ({ key }) =>
        useApiResource((signal) => {
          signals.push(signal)
          return new Promise(() => {})
        }, key),
      { initialProps: { key: 'a' } },
    )

    rerender({ key: 'b' })

    expect(signals[0].aborted).toBe(true)
    expect(signals[1].aborted).toBe(false)
  })

  it('chave null não carrega nada', () => {
    const loader = vi.fn()
    renderHook(() => useApiResource(loader, null))

    expect(loader).not.toHaveBeenCalled()
  })

  it('reload repete o pedido', async () => {
    const loader = vi.fn().mockResolvedValueOnce(1).mockResolvedValueOnce(2)
    const { result } = renderHook(() => useApiResource(loader, 'a'))
    await waitFor(() => expect(result.current.data).toBe(1))

    act(() => result.current.reload())

    await waitFor(() => expect(result.current.data).toBe(2))
    expect(loader).toHaveBeenCalledTimes(2)
  })

  describe('reload com o dado já carregado', () => {
    it('mantém o dado anterior na tela, com status "ready" e refreshing, até a resposta chegar', async () => {
      let answer
      const loader = vi
        .fn()
        .mockResolvedValueOnce(1)
        .mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
      const { result } = renderHook(() => useApiResource(loader, 'a'))
      await waitFor(() => expect(result.current.data).toBe(1))
      expect(result.current.refreshing).toBe(false)

      act(() => result.current.reload())

      expect(result.current.status).toBe('ready')
      expect(result.current.data).toBe(1)
      expect(result.current.refreshing).toBe(true)

      await act(async () => answer(2))

      expect(result.current.status).toBe('ready')
      expect(result.current.data).toBe(2)
      expect(result.current.refreshing).toBe(false)
    })

    it('erro na recarga vai para "error", como numa carga comum, sem refreshing', async () => {
      const error = Object.assign(new Error('x'), { code: 'NETWORK_ERROR' })
      const loader = vi.fn().mockResolvedValueOnce(1).mockRejectedValueOnce(error)
      const { result } = renderHook(() => useApiResource(loader, 'a'))
      await waitFor(() => expect(result.current.data).toBe(1))

      act(() => result.current.reload())

      await waitFor(() => expect(result.current.status).toBe('error'))
      expect(result.current.error).toBe(error)
      expect(result.current.data).toBeNull()
      expect(result.current.refreshing).toBe(false)
    })

    it('recarregar depois de um erro volta a "loading" (não há dado para manter)', async () => {
      const loader = vi.fn().mockRejectedValueOnce(new Error('x')).mockReturnValueOnce(new Promise(() => {}))
      const { result } = renderHook(() => useApiResource(loader, 'a'))
      await waitFor(() => expect(result.current.status).toBe('error'))

      act(() => result.current.reload())

      expect(result.current.status).toBe('loading')
      expect(result.current.refreshing).toBe(false)
    })

    it('trocar a chave durante a recarga descarta o dado e volta a "loading" (nunca mostra dado de outro pedido)', async () => {
      const loader = vi.fn((signal, key) => (key === 'b' ? new Promise(() => {}) : Promise.resolve(key)))
      const { result, rerender } = renderHook(({ key }) => useApiResource((signal) => loader(signal, key), key), {
        initialProps: { key: 'a' },
      })
      await waitFor(() => expect(result.current.data).toBe('a'))
      act(() => result.current.reload())
      expect(result.current.refreshing).toBe(true)

      rerender({ key: 'b' })

      expect(result.current.status).toBe('loading')
      expect(result.current.data).toBeNull()
      expect(result.current.refreshing).toBe(false)
    })
  })
})
