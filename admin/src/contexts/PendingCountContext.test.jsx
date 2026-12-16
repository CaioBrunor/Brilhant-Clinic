// @vitest-environment jsdom
import { act, cleanup, render, screen } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiError, json, OWNER, RECEPTION, sessionFor, stubApi } from '../test/api.js'
import { PendingCountProvider } from './PendingCountContext.jsx'
import { StaffAuthContext } from './staffAuthContext.js'
import { usePendingCount } from './usePendingCount.js'

const COUNT = 'GET /api/admin/appointments/pending-count'

let visibility = 'visible'
let pending
let probe

function Probe() {
  const value = usePendingCount()

  // O teste lê o contexto de fora: atualizado depois de cada renderização.
  useEffect(() => {
    probe = value
  })

  return <p data-testid="count">{value.count}</p>
}

function renderProvider(staff = OWNER, permissions = sessionFor(staff).permissions) {
  return render(
    <StaffAuthContext value={{ staff, permissions }}>
      <PendingCountProvider>
        <Probe />
      </PendingCountProvider>
    </StaffAuthContext>,
  )
}

const setVisibility = (state) => {
  visibility = state
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: false })
  visibility = 'visible'
  pending = { requested: 3, pendingApproval: 2, awaitingOutcome: 1 }
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility })
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const flush = () => act(async () => {})
const tick = (ms) => act(async () => vi.advanceTimersByTimeAsync(ms))

describe('PendingCountProvider', () => {
  it('busca ao abrir e soma conforme o perfil: proprietária inclui o que espera a aprovação dela', async () => {
    stubApi({ [COUNT]: () => json({ data: pending }) })
    renderProvider(OWNER)
    await flush()

    expect(screen.getByTestId('count').textContent).toBe('6')
  })

  it('recepção: pedidos + sem resultado (os registros dela que esperam a proprietária não contam)', async () => {
    stubApi({ [COUNT]: () => json({ data: pending }) })
    renderProvider(RECEPTION)
    await flush()

    expect(screen.getByTestId('count').textContent).toBe('4')
  })

  it('consulta a cada 60 segundos, só com a aba visível', async () => {
    const api = stubApi({ [COUNT]: () => json({ data: pending }) })
    renderProvider()
    await flush()
    expect(api.callsTo(COUNT)).toHaveLength(1)

    await tick(59_000)
    expect(api.callsTo(COUNT)).toHaveLength(1)
    await tick(1_000)
    expect(api.callsTo(COUNT)).toHaveLength(2)

    // Aba escondida: o tempo passa e nada é pedido.
    setVisibility('hidden')
    await tick(180_000)
    expect(api.callsTo(COUNT)).toHaveLength(2)

    // Ao voltar a ficar visível, atualiza na hora.
    setVisibility('visible')
    await flush()
    expect(api.callsTo(COUNT)).toHaveLength(3)
  })

  it('anuncia só quando o número aumenta (não na primeira leitura nem quando diminui)', async () => {
    stubApi({ [COUNT]: () => json({ data: pending }) })
    renderProvider()
    await flush()
    expect(probe.announcement).toBe('')

    pending = { requested: 5, pendingApproval: 2, awaitingOutcome: 1 }
    await tick(60_000)
    expect(probe.count).toBe(8)
    expect(probe.announcement).toBe('Há 8 pendências.')

    pending = { requested: 1, pendingApproval: 0, awaitingOutcome: 0 }
    await tick(60_000)
    expect(probe.count).toBe(1)
    expect(probe.announcement).toBe('')
  })

  it('refresh atualiza na hora (depois de uma ação)', async () => {
    const api = stubApi({ [COUNT]: () => json({ data: pending }) })
    renderProvider()
    await flush()

    pending = { requested: 0, pendingApproval: 0, awaitingOutcome: 0 }
    await act(async () => probe.refresh())

    expect(api.callsTo(COUNT)).toHaveLength(2)
    expect(probe.count).toBe(0)
  })

  it('sem a permissão de ver a agenda, não consulta nada', async () => {
    const api = stubApi({ [COUNT]: () => json({ data: pending }) })
    renderProvider(RECEPTION, ['account.self'])
    await flush()
    await tick(120_000)

    expect(api.callsTo(COUNT)).toHaveLength(0)
    expect(probe.count).toBe(0)
  })

  it('se a consulta falha, mantém o número anterior e tenta de novo no próximo ciclo', async () => {
    let fail = false
    const api = stubApi({
      [COUNT]: () => {
        if (fail) {
          throw new TypeError('Failed to fetch')
        }
        return json({ data: pending })
      },
    })
    renderProvider()
    await flush()

    fail = true
    await tick(60_000)
    expect(probe.count).toBe(6)

    fail = false
    pending = { requested: 1, pendingApproval: 0, awaitingOutcome: 0 }
    await tick(60_000)
    expect(probe.count).toBe(1)
    expect(api.callsTo(COUNT)).toHaveLength(3)
  })

  describe('limite de requisições (429)', () => {
    const limited = (retryAfter) => apiError(429, 'TOO_MANY_REQUESTS', 'Limite.', retryAfter ? { 'Retry-After': String(retryAfter) } : {})

    it('não consulta de novo antes de passar o Retry-After, nem pelo ciclo de 60 s nem ao voltar à aba', async () => {
      let limit = true
      const api = stubApi({ [COUNT]: () => (limit ? limited(150) : json({ data: pending })) })
      renderProvider()
      await flush()
      expect(api.callsTo(COUNT)).toHaveLength(1)

      await tick(60_000)
      await tick(60_000)
      setVisibility('hidden')
      setVisibility('visible')
      await flush()
      expect(api.callsTo(COUNT)).toHaveLength(1)

      // Passados os 150 s, o ciclo volta a consultar e a contagem aparece.
      limit = false
      await tick(60_000)
      expect(api.callsTo(COUNT)).toHaveLength(2)
      expect(probe.count).toBe(6)
    })

    it('o refresh pedido depois de uma ação também espera', async () => {
      const api = stubApi({ [COUNT]: () => limited(90) })
      renderProvider()
      await flush()

      await act(async () => probe.refresh())

      expect(api.callsTo(COUNT)).toHaveLength(1)
    })

    it('429 sem Retry-After espera ao menos um ciclo (60 s)', async () => {
      const api = stubApi({ [COUNT]: () => limited() })
      renderProvider()
      await flush()

      await act(async () => probe.refresh())
      expect(api.callsTo(COUNT)).toHaveLength(1)

      await tick(60_000)
      expect(api.callsTo(COUNT)).toHaveLength(2)
    })

    it('outra falha (500) não bloqueia o próximo pedido', async () => {
      const api = stubApi({ [COUNT]: () => apiError(500, 'INTERNAL_ERROR') })
      renderProvider()
      await flush()

      await act(async () => probe.refresh())

      expect(api.callsTo(COUNT)).toHaveLength(2)
    })
  })
})
