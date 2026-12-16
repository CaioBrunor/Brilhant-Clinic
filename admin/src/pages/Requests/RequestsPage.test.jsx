// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { PendingCountContext } from '../../contexts/pendingCountContext.js'
import { apiError, json, OWNER, RECEPTION, stubApi } from '../../test/api.js'
import { appointment, renderRoute, stubDialog, unstubDialog } from '../../test/agenda.jsx'
import { RequestsPage } from './RequestsPage.jsx'

const PENDING = 'GET /api/admin/appointments/pending'

beforeAll(stubDialog)
afterAll(unstubDialog)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const site = (id, name) => appointment({ id, patient: { type: 'ACCOUNT', name, phone: '+5583988081231' } })
const offsite = (id, name, actions) =>
  appointment({
    id,
    status: 'PENDING_APPROVAL',
    source: 'OFFSITE',
    createdBy: { id: 's2', name: 'Maria Souza' },
    patient: { type: 'GUEST', name, phone: '+5583911112222' },
    allowedActions: actions,
  })
const finished = (id, name) =>
  appointment({
    id,
    status: 'CONFIRMED',
    startsAt: '2026-11-20T12:00:00.000Z',
    endsAt: '2026-11-20T13:00:00.000Z',
    patient: { type: 'ACCOUNT', name, phone: '+5583988081231' },
    allowedActions: ['complete', 'noShow'],
  })

const empty = { requested: [], pendingApproval: [], awaitingOutcome: [], nextCursor: null }

function renderRequests({ staff = OWNER, data = empty, routes = {} } = {}) {
  const refresh = vi.fn()
  const api = stubApi({ [PENDING]: () => json({ data }), ...routes })
  const Page = (
    <PendingCountContext value={{ count: 0, announcement: '', refresh }}>
      <RequestsPage />
    </PendingCountContext>
  )
  renderRoute(Page, { staff, path: '/pedidos' })

  return { api, refresh }
}

const group = (name) => screen.getByRole('region', { name: new RegExp(name) })

describe('Pedidos: os três grupos', () => {
  it('cada grupo tem título com a contagem entre parênteses', async () => {
    renderRequests({
      data: { ...empty, requested: [site('a', 'Maria'), site('b', 'Joana')], pendingApproval: [offsite('c', 'Rita', ['approve', 'reject'])], awaitingOutcome: [finished('d', 'Lia')] },
    })

    expect(await screen.findByRole('heading', { level: 2, name: 'Pedidos do site (2)' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Aguardando aprovação (1)' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Consultas sem resultado (1)' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Pedidos' })).toBeTruthy()
  })

  it('para a recepção, o segundo grupo é "Enviados para aprovação"', async () => {
    renderRequests({ staff: RECEPTION, data: { ...empty, pendingApproval: [offsite('c', 'Rita', ['withdraw'])] } })

    expect(await screen.findByRole('heading', { level: 2, name: 'Enviados para aprovação (1)' })).toBeTruthy()
    expect(within(group('Enviados para aprovação')).getByRole('button', { name: 'Retirar' })).toBeTruthy()
  })

  it('cada grupo vazio tem o seu texto', async () => {
    renderRequests()

    expect(await screen.findByText('Nenhum pedido novo do site.')).toBeTruthy()
    expect(screen.getByText('Nada aguardando aprovação.')).toBeTruthy()
    expect(screen.getByText('Nenhuma consulta sem resultado.')).toBeTruthy()
  })

  it('grupo vazio da recepção: "Nenhum registro seu aguardando aprovação."', async () => {
    renderRequests({ staff: RECEPTION })

    expect(await screen.findByText('Nenhum registro seu aguardando aprovação.')).toBeTruthy()
  })

  it('carregando: avisa o que carrega e mostra esqueletos', () => {
    renderRequests({ routes: { [PENDING]: () => new Promise(() => {}) } })

    expect(screen.getByText('Carregando os pedidos')).toBeTruthy()
    expect(document.querySelectorAll('.skeleton').length).toBeGreaterThan(0)
  })

  it('erro: aviso e "Tentar novamente" refaz o pedido', async () => {
    let fail = true
    const { api } = renderRequests({
      routes: { [PENDING]: () => (fail ? apiError(500, 'INTERNAL_ERROR') : json({ data: empty })) },
    })

    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível carregar os pedidos.')
    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByText('Nenhum pedido novo do site.')).toBeTruthy()
    expect(api.callsTo(PENDING)).toHaveLength(2)
  })
})

describe('Pedidos: agir', () => {
  it('confirmar um pedido: o cartão sai do grupo, o aviso de resultado aparece e o contador atualiza', async () => {
    const { refresh } = renderRequests({
      data: { ...empty, requested: [site('a', 'Maria Silva'), site('b', 'Joana')] },
      routes: {
        'POST /api/admin/appointments/a/confirm': () => json({ data: { appointment: appointment({ id: 'a', status: 'CONFIRMED', allowedActions: [] }) } }),
      },
    })
    await screen.findByText('Maria Silva')

    fireEvent.click(within(screen.getAllByRole('article')[0]).getByRole('button', { name: 'Confirmar' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmar pedido' }))

    expect(await screen.findByText('Pedido de Maria Silva confirmado.')).toBeTruthy()
    await waitFor(() => expect(screen.queryByRole('heading', { level: 3, name: 'Maria Silva' })).toBeNull())
    expect(screen.getByRole('heading', { level: 2, name: 'Pedidos do site (1)' })).toBeTruthy()
    expect(refresh).toHaveBeenCalled()
  })

  it('o cartão confirmado sai da lista e o foco não fica no <body>: vai ao título da página', async () => {
    renderRequests({
      data: { ...empty, requested: [site('a', 'Maria Silva'), site('b', 'Joana')] },
      routes: {
        'POST /api/admin/appointments/a/confirm': () => json({ data: { appointment: appointment({ id: 'a', status: 'CONFIRMED', allowedActions: [] }) } }),
      },
    })
    await screen.findByText('Maria Silva')
    const confirm = within(screen.getAllByRole('article')[0]).getByRole('button', { name: 'Confirmar' })
    confirm.focus()

    fireEvent.click(confirm)
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmar pedido' }))

    await waitFor(() => expect(confirm.isConnected).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Pedidos' })))
  })

  it('409: a lista recarregada continua na tela (aria-busy) e, se o cartão saiu, o foco vai ao título', async () => {
    let release
    let calls = 0
    renderRequests({
      data: { ...empty, requested: [site('a', 'Maria Silva')] },
      routes: {
        [PENDING]: () => {
          calls += 1
          return calls === 1
            ? json({ data: { ...empty, requested: [site('a', 'Maria Silva')] } })
            : new Promise((resolve) => (release = () => resolve(json({ data: empty }))))
        },
        'POST /api/admin/appointments/a/confirm': () => apiError(409, 'INVALID_TRANSITION'),
      },
    })
    await screen.findByText('Maria Silva')
    const confirm = screen.getByRole('button', { name: 'Confirmar' })
    confirm.focus()

    fireEvent.click(confirm)
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmar pedido' }))

    await waitFor(() => expect(calls).toBe(2))
    // Recarregando: o cartão e o botão seguem no documento e a região avisa que está ocupada.
    expect(confirm.isConnected).toBe(true)
    expect(document.querySelector('.requests-page [aria-busy="true"]')).not.toBeNull()
    expect(document.querySelectorAll('.skeleton')).toHaveLength(0)

    await act(async () => release())

    expect(await screen.findByText('Nenhum pedido novo do site.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Pedidos' })))
  })

  it('recusar pede confirmação, com "Voltar" como opção principal', async () => {
    renderRequests({ data: { ...empty, requested: [site('a', 'Maria Silva')] } })
    await screen.findByText('Maria Silva')

    fireEvent.click(screen.getByRole('button', { name: 'Recusar' }))

    const dialog = screen.getByRole('dialog', { name: 'Recusar este pedido?' })
    expect(within(dialog).getByRole('button', { name: 'Voltar' }).classList.contains('button--primary')).toBe(true)
  })

  it('409: avisa que outra pessoa atualizou e recarrega a lista', async () => {
    let calls = 0
    const { api } = renderRequests({
      data: { ...empty, requested: [site('a', 'Maria Silva')] },
      routes: {
        [PENDING]: () => {
          calls += 1
          return json({ data: calls === 1 ? { ...empty, requested: [site('a', 'Maria Silva')] } : empty })
        },
        'POST /api/admin/appointments/a/confirm': () => apiError(409, 'INVALID_TRANSITION'),
      },
    })
    await screen.findByText('Maria Silva')

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Confirmar pedido' }))

    expect(await screen.findByText('Esta consulta foi atualizada por outra pessoa. A lista foi atualizada.')).toBeTruthy()
    expect(await screen.findByText('Nenhum pedido novo do site.')).toBeTruthy()
    expect(api.callsTo(PENDING)).toHaveLength(2)
  })

  it('o aviso de resultado não some sozinho: fecha pelo botão', async () => {
    renderRequests({
      data: { ...empty, awaitingOutcome: [finished('d', 'Lia')] },
      routes: {
        'POST /api/admin/appointments/d/no-show': () => json({ data: { appointment: { ...finished('d', 'Lia'), status: 'NO_SHOW', allowedActions: [] } } }),
      },
    })
    await screen.findByText('Lia')

    fireEvent.click(screen.getByRole('button', { name: 'Faltou' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Marcar falta' }))
    expect(await screen.findByText('Falta de Lia registrada.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByText('Falta de Lia registrada.')).toBeNull()
  })

  it('sem conexão, os botões que gravam ficam desabilitados', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    renderRequests({ data: { ...empty, requested: [site('a', 'Maria Silva')] } })
    await screen.findByText('Maria Silva')

    expect(screen.getByRole('button', { name: 'Confirmar' }).hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('button', { name: 'Recusar' }).hasAttribute('disabled')).toBe(true)
  })
})

describe('Pedidos: mais de uma página', () => {
  it('"Carregar mais" busca a página seguinte com o cursor e soma aos grupos', async () => {
    const { api } = renderRequests({
      data: { ...empty, requested: [site('a', 'Maria Silva')], nextCursor: 'c1' },
      routes: {
        [PENDING]: ({ url }) =>
          json({
            data: url.includes('cursor=c1')
              ? { ...empty, requested: [site('b', 'Joana Lima')], awaitingOutcome: [finished('d', 'Lia')], nextCursor: null }
              : { ...empty, requested: [site('a', 'Maria Silva')], nextCursor: 'c1' },
          }),
      },
    })
    await screen.findByText('Maria Silva')

    fireEvent.click(screen.getByRole('button', { name: 'Carregar mais' }))

    expect(await screen.findByText('Joana Lima')).toBeTruthy()
    expect(screen.getByText('Maria Silva')).toBeTruthy()
    expect(screen.getByText('Lia')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Pedidos do site (2)' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
    expect(api.callsTo(PENDING)[1][0]).toContain('cursor=c1')
  })

  it('sem próxima página, não há botão', async () => {
    renderRequests({ data: { ...empty, requested: [site('a', 'Maria Silva')] } })
    await screen.findByText('Maria Silva')

    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
  })

  it('falha ao carregar mais: avisa e o botão continua', async () => {
    let first = true
    renderRequests({
      data: { ...empty, requested: [site('a', 'Maria Silva')], nextCursor: 'c1' },
      routes: {
        [PENDING]: () => {
          if (first) {
            first = false
            return json({ data: { ...empty, requested: [site('a', 'Maria Silva')], nextCursor: 'c1' } })
          }
          return apiError(500, 'INTERNAL_ERROR')
        },
      },
    })
    await screen.findByText('Maria Silva')

    fireEvent.click(screen.getByRole('button', { name: 'Carregar mais' }))

    expect(await screen.findByText('Não foi possível carregar mais pedidos. Tente de novo.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Carregar mais' })).toBeTruthy()
  })
})

describe('Pedidos e dinheiro', () => {
  it('nenhum valor aparece, nem se a resposta trouxer campos de dinheiro', async () => {
    renderRequests({ data: { ...empty, requested: [{ ...site('a', 'Maria Silva'), amountCents: 987654 }] } })
    await screen.findByText('Maria Silva')

    expect(document.body.textContent).not.toMatch(/987654|9\.876|R\$/)
  })
})

describe('Pedidos: grade de cartões', () => {
  it('cada grupo usa a grade de cartões (24 rem no mínimo, definido no CSS da tela)', async () => {
    renderRequests({ data: { ...empty, requested: [site('a', 'Maria'), site('b', 'Joana')] } })
    await screen.findByRole('heading', { level: 2, name: 'Pedidos do site (2)' })

    const list = within(group('Pedidos do site')).getByRole('list')

    expect(list.className).toBe('requests-page__grid card-grid card-grid--even')
    expect(within(list).getAllByRole('listitem').length).toBeGreaterThanOrEqual(2)
  })
})

describe('Pedidos: produtos que acabaram com a consulta (stockAlerts)', () => {
  const COMPLETE = 'POST /api/admin/appointments/d/complete'
  const alert = { itemId: 'i1', name: 'Ácido hialurônico', unit: 'frasco', quantity: 0, shortfall: 0 }

  async function markAttended(alerts) {
    const result = renderRequests({
      staff: RECEPTION,
      data: { ...empty, awaitingOutcome: [finished('d', 'Lia')] },
      routes: {
        [COMPLETE]: () => json({ data: { appointment: { ...finished('d', 'Lia'), status: 'COMPLETED', allowedActions: [] }, ...(alerts && { stockAlerts: alerts }) } }),
      },
    })
    fireEvent.click(await screen.findByRole('button', { name: 'Compareceu' }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Compareceu/ }))

    return result
  }

  it('com alerta, o aviso de sucesso fica e o aviso de estoque entra abaixo dele, na página', async () => {
    await markAttended([alert])

    expect(await screen.findByText('Ácido hialurônico acabou com esta consulta.')).toBeTruthy()
    expect(screen.getByText('Confira o estoque e use “Repor” quando chegar mais.')).toBeTruthy()
  })

  it('sem alerta, nada muda', async () => {
    await markAttended(null)
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())

    expect(screen.queryByText(/acabou/)).toBeNull()
  })
})

