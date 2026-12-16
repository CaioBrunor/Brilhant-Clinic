// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { json, stubApi } from '../test/api.js'
import { useSessionRenewal } from './useSessionRenewal.js'

const ME = 'GET /api/admin/auth/me'

function Field() {
  useSessionRenewal()

  return <input aria-label="Resposta" />
}

let api

beforeEach(() => {
  vi.useFakeTimers()
  api = stubApi({ [ME]: () => json({ data: { staff: {}, permissions: [] } }) })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const type = async () => {
  fireEvent.input(screen.getByLabelText('Resposta'), { target: { value: 'a' } })
  await act(() => vi.advanceTimersByTimeAsync(0))
}

describe('renovação da sessão ao digitar', () => {
  it('sem digitação, nada é chamado, por mais tempo que passe', async () => {
    render(<Field />)

    await act(() => vi.advanceTimersByTimeAsync(30 * 60_000))

    expect(api.callsTo(ME)).toHaveLength(0)
  })

  it('digitar renova no máximo uma vez a cada 5 minutos', async () => {
    render(<Field />)

    await type()
    await type()
    expect(api.callsTo(ME)).toHaveLength(1)

    await act(() => vi.advanceTimersByTimeAsync(4 * 60_000))
    await type()
    expect(api.callsTo(ME)).toHaveLength(1)

    await act(() => vi.advanceTimersByTimeAsync(61_000))
    await type()
    expect(api.callsTo(ME)).toHaveLength(2)
  })

  it('só o evento input conta: teclas e cliques sozinhos não chamam a API', async () => {
    render(<Field />)

    fireEvent.keyDown(screen.getByLabelText('Resposta'), { key: 'a' })
    fireEvent.click(screen.getByLabelText('Resposta'))
    await act(() => vi.advanceTimersByTimeAsync(0))

    expect(api.callsTo(ME)).toHaveLength(0)
  })
})
