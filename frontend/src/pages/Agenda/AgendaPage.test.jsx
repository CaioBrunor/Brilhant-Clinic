// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { AuthContext } from '../../contexts/authContext.js'
import { AgendaPage } from './AgendaPage.jsx'

beforeAll(() => {
  window.matchMedia = vi.fn(() => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

beforeEach(() => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

const upcoming = {
  id: 'u1',
  status: 'CONFIRMED',
  startsAt: '2026-12-02T15:00:00.000Z',
  endsAt: '2026-12-02T16:00:00.000Z',
  service: { id: 's1', name: 'Botox' },
  professional: { id: 'p1', name: 'Brunna Emanuelly' },
  canCancel: true,
}

const pending = { id: 'a1', startsAt: '2026-11-12T15:00:00.000Z', service: { name: 'Design de sorriso' } }

function stubApi({ rating = () => json({ data: { appointment: pending } }), appointments = () => json({ data: { appointments: [upcoming], nextCursor: null } }) } = {}) {
  const mock = vi.fn(async (url) => {
    if (String(url).startsWith('/api/ratings/pending')) {
      return rating()
    }

    if (String(url).startsWith('/api/appointments')) {
      return appointments()
    }

    throw new Error(`Chamada sem resposta simulada: ${url}`)
  })
  vi.stubGlobal('fetch', mock)
  return mock
}

function renderPage(session = { status: 'authenticated', user: { name: 'Maria' }, expireSession: vi.fn() }) {
  render(
    <AuthContext value={session}>
      <MemoryRouter>
        <AgendaPage />
      </MemoryRouter>
    </AuthContext>,
  )

  return session
}

const question = 'De 0 a 10, quanto você recomendaria a Brilhant Clinic a um amigo ou familiar?'

describe('Minha agenda: nota do paciente', () => {
  it('mostra o cartão da nota no topo, antes da lista de consultas', async () => {
    stubApi()
    renderPage()

    expect(await screen.findByText(question)).toBeTruthy()
    expect(await screen.findByText('Botox')).toBeTruthy()
    expect(screen.getByText('Consulta de 12/11, Design de sorriso')).toBeTruthy()

    const prompt = screen.getByText(question).closest('form')
    const list = screen.getByRole('list')

    expect(prompt.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
  })

  it('sem consulta para avaliar (null), nada aparece', async () => {
    stubApi({ rating: () => json({ data: { appointment: null } }) })
    renderPage()

    await screen.findByText('Botox')

    expect(screen.queryByText(question)).toBeNull()
  })

  it('se a chamada da nota falha, a agenda funciona e nenhum erro aparece por causa dela', async () => {
    stubApi({ rating: () => json({ error: { code: 'INTERNAL_ERROR', message: 'x' } }, 500) })
    renderPage()

    expect(await screen.findByText('Botox')).toBeTruthy()
    expect(screen.queryByText(question)).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('resposta fora do formato também não mostra o cartão nem derruba a agenda', async () => {
    stubApi({ rating: () => json({ data: {} }) })
    renderPage()

    expect(await screen.findByText('Botox')).toBeTruthy()
    expect(screen.queryByText(question)).toBeNull()
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('"Agora não" some com o cartão e a agenda continua; nada vai para o armazenamento', async () => {
    stubApi()
    renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Agora não' }))

    await waitFor(() => expect(screen.queryByText(question)).toBeNull())
    expect(screen.getByText('Botox')).toBeTruthy()
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('responder envia a nota da consulta certa e agradece', async () => {
    const mock = stubApi()
    mock.mockImplementation(async (url) => {
      if (String(url) === '/api/appointments/a1/rating') {
        return json({ data: { rating: { score: 10, createdAt: '2026-11-24T15:00:00.000Z' } } }, 201)
      }

      if (String(url).startsWith('/api/ratings/pending')) {
        return json({ data: { appointment: pending } })
      }

      return json({ data: { appointments: [upcoming], nextCursor: null } })
    })
    renderPage()

    fireEvent.click(await screen.findByRole('radio', { name: '10, recomendaria com certeza' }))
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))

    expect(await screen.findByText('Obrigado pela resposta.')).toBeTruthy()
    const call = mock.mock.calls.find(([url]) => String(url).endsWith('/rating'))
    expect(JSON.parse(call[1].body)).toEqual({ score: 10 })
  })

  it('401 ao enviar encerra a sessão local (como as outras chamadas da página)', async () => {
    const mock = stubApi()
    mock.mockImplementation(async (url) => {
      if (String(url).endsWith('/rating')) {
        return json({ error: { code: 'UNAUTHENTICATED', message: 'x' } }, 401)
      }

      if (String(url).startsWith('/api/ratings/pending')) {
        return json({ data: { appointment: pending } })
      }

      return json({ data: { appointments: [upcoming], nextCursor: null } })
    })
    const session = renderPage()

    fireEvent.click(await screen.findByRole('radio', { name: '5' }))
    fireEvent.click(screen.getByRole('button', { name: 'Enviar' }))

    await waitFor(() => expect(session.expireSession).toHaveBeenCalled())
  })

  it('pede a consulta pendente uma vez só ao abrir a página', async () => {
    const mock = stubApi()
    renderPage()
    await screen.findByText('Botox')

    const calls = mock.mock.calls.filter(([url]) => String(url).startsWith('/api/ratings/pending'))

    expect(calls).toHaveLength(1)
  })
})
