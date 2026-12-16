// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiError, json, OWNER, RECEPTION, stubApi } from '../../test/api.js'
import { appointment, block, NOW, renderRoute, stubDialog, stubViewport, unstubDialog } from '../../test/agenda.jsx'
import { AgendaPage } from './AgendaPage.jsx'

const APPOINTMENTS = 'GET /api/admin/appointments'
const BLOCKS = 'GET /api/admin/blocks'

beforeAll(stubDialog)
afterAll(unstubDialog)

beforeEach(() => {
  // Só a data é falsa: os temporizadores seguem reais (os testes esperam respostas assíncronas).
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function renderAgenda({ staff = OWNER, desktop = false, entry = '/agenda', list = [appointment()], blocks = [], routes = {} } = {}) {
  stubViewport({ desktop })
  const api = stubApi({
    [APPOINTMENTS]: () => json({ data: { timeZone: 'America/Fortaleza', appointments: list } }),
    [BLOCKS]: () => json({ data: { blocks } }),
    ...routes,
  })
  const router = renderRoute(<AgendaPage />, {
    staff,
    path: '/agenda',
    entry,
    extra: [{ path: '/consultas/nova', element: <p>nova consulta</p> }],
  })

  return { api, router }
}

const lastQuery = (api, key) => {
  const calls = api.callsTo(key)
  return new URL(calls.at(-1)[0], 'http://x').searchParams
}

describe('Agenda no celular: um dia', () => {
  it('carregando: avisa o que carrega; depois mostra o dia com a contagem e o seletor', async () => {
    renderAgenda({ list: [appointment(), appointment({ id: 'a2', patient: { type: 'GUEST', name: 'Joana', phone: '+5583911112222' } })] })

    expect(screen.getByText('Carregando a agenda')).toBeTruthy()
    expect(await screen.findByText('2 consultas')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Agenda' })).toBeTruthy()
    expect(screen.getByText('ter., 24 de nov.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Hoje' })).toBeTruthy()
  })

  it('pede só o dia de hoje na clínica, consultas e bloqueios em paralelo', async () => {
    const { api } = renderAgenda()
    await screen.findByText('1 consulta')

    expect(Object.fromEntries(lastQuery(api, APPOINTMENTS))).toEqual({ from: '2026-11-24', to: '2026-11-24' })
    expect(Object.fromEntries(lastQuery(api, BLOCKS))).toEqual({ from: '2026-11-24', to: '2026-11-24' })
  })

  it('cada consulta é uma linha com hora, estado, nome, telefone e procedimento; o telefone não é link', async () => {
    renderAgenda()

    // O nome acessível começa pelo texto visível (a hora) e termina em "Abrir detalhes".
    const row = await screen.findByRole('button', { name: /^18:00–19:00.*Maria Silva.*Design de sorriso\. Abrir detalhes$/ })
    expect(within(row).getByText('18:00–19:00')).toBeTruthy()
    expect(within(row).getByText('(83) 98808-1231 · Design de sorriso')).toBeTruthy()
    expect(screen.queryByRole('link', { name: /98808/ })).toBeNull()
  })

  it('bloqueios aparecem como faixa, na ordem do horário', async () => {
    renderAgenda({
      list: [appointment({ startsAt: '2026-11-24T12:00:00.000Z', endsAt: '2026-11-24T13:00:00.000Z' })],
      blocks: [block()],
    })

    expect(await screen.findByText('Bloqueado das 12:00 às 14:00')).toBeTruthy()
    expect(screen.getByText('Almoço')).toBeTruthy()
    const items = screen.getAllByRole('listitem')
    expect(items[0].textContent).toContain('Maria Silva')
    expect(items[1].textContent).toContain('Bloqueado')
  })

  it('dia sem consultas: diz que não há e oferece registrar uma', async () => {
    renderAgenda({ list: [] })

    expect(await screen.findByText('Nenhuma consulta neste dia.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Registrar consulta' }).getAttribute('href')).toBe('/consultas/nova')
  })

  it('erro: aviso e "Tentar novamente" refaz o pedido', async () => {
    let fail = true
    const { api } = renderAgenda({
      routes: {
        [APPOINTMENTS]: () => (fail ? apiError(500, 'INTERNAL_ERROR') : json({ data: { appointments: [appointment()] } })),
      },
    })

    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível carregar a agenda.')
    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByText('1 consulta')).toBeTruthy()
    expect(api.callsTo(APPOINTMENTS).length).toBeGreaterThanOrEqual(2)
  })

  it('as setas trocam o dia (e o endereço); "Hoje" volta', async () => {
    const { api, router } = renderAgenda()
    await screen.findByText('1 consulta')

    fireEvent.click(screen.getByRole('button', { name: 'Próximo dia' }))

    await screen.findByText('qua., 25 de nov.')
    expect(router.state.location.search).toBe('?dia=2026-11-25')
    await waitFor(() => expect(lastQuery(api, APPOINTMENTS).get('from')).toBe('2026-11-25'))

    fireEvent.click(screen.getByRole('button', { name: 'Dia anterior' }))
    await screen.findByText('ter., 24 de nov.')

    fireEvent.click(screen.getByRole('button', { name: 'Próximo dia' }))
    await screen.findByText('qua., 25 de nov.')
    fireEvent.click(screen.getByRole('button', { name: 'Hoje' }))
    await screen.findByText('ter., 24 de nov.')
    expect(router.state.location.search).toBe('')
  })

  it('um endereço com dia inválido abre hoje', async () => {
    renderAgenda({ entry: '/agenda?dia=<script>' })

    expect(await screen.findByText('ter., 24 de nov.')).toBeTruthy()
  })
})

describe('Agenda: janela da recepção (60 dias atrás a 180 à frente)', () => {
  it('a proprietária navega sem limite', async () => {
    renderAgenda({ entry: '/agenda?dia=2020-01-01' })

    expect(await screen.findByText('qua., 1 de jan.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Dia anterior' }).hasAttribute('disabled')).toBe(false)
  })

  it('a recepção é levada para dentro da janela e a seta do limite é desabilitada', async () => {
    const { api } = renderAgenda({ staff: RECEPTION, entry: '/agenda?dia=2020-01-01' })

    expect(await screen.findByText('sex., 25 de set.')).toBeTruthy()
    expect(lastQuery(api, APPOINTMENTS).get('from')).toBe('2026-09-25')
    expect(screen.getByRole('button', { name: 'Dia anterior' }).hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('button', { name: 'Próximo dia' }).hasAttribute('disabled')).toBe(false)
  })

  it('na ponta da frente, a seta "Próximo dia" é desabilitada', async () => {
    renderAgenda({ staff: RECEPTION, entry: '/agenda?dia=2027-05-23' })

    await screen.findByText('dom., 23 de mai.')
    expect(screen.getByRole('button', { name: 'Próximo dia' }).hasAttribute('disabled')).toBe(true)
  })

  it('uma resposta 403 da API vira um aviso claro, não uma tela quebrada', async () => {
    renderAgenda({ staff: RECEPTION, routes: { [APPOINTMENTS]: () => apiError(403, 'FORBIDDEN') } })

    expect((await screen.findByRole('alert')).textContent).toContain('Você não tem permissão para ver estas datas.')
  })
})

describe('Agenda no desktop: a semana', () => {
  it('pede a semana inteira (segunda a domingo) e mostra uma seção por dia', async () => {
    const { api } = renderAgenda({
      desktop: true,
      list: [appointment(), appointment({ id: 'a2', startsAt: '2026-11-26T12:00:00.000Z', endsAt: '2026-11-26T13:00:00.000Z', patient: { type: 'GUEST', name: 'Joana', phone: '+5583911112222' } })],
    })

    expect(await screen.findByText('23 a 29 de nov. de 2026')).toBeTruthy()
    expect(Object.fromEntries(lastQuery(api, APPOINTMENTS))).toEqual({ from: '2026-11-23', to: '2026-11-29' })
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(7)
    expect(screen.getByRole('heading', { level: 2, name: /Terça-feira, 24 de novembro/ })).toBeTruthy()
    expect(screen.getByText('Hoje')).toBeTruthy()
    expect(screen.getAllByRole('table')).toHaveLength(2)
    expect(screen.getAllByText('Sem consultas')).toHaveLength(5)
  })

  it('a recepção na última semana da janela tem a semana cortada na borda e não vai além', async () => {
    const { api } = renderAgenda({ desktop: true, staff: RECEPTION, entry: '/agenda?dia=2027-05-20' })

    await screen.findByText('17 a 23 de mai. de 2027')
    expect(Object.fromEntries(lastQuery(api, APPOINTMENTS))).toEqual({ from: '2027-05-17', to: '2027-05-23' })
    expect(screen.getByRole('button', { name: 'Próxima semana' }).hasAttribute('disabled')).toBe(true)
  })

  it('"Esta semana" volta à semana de hoje', async () => {
    renderAgenda({ desktop: true })
    await screen.findByText('23 a 29 de nov. de 2026')

    fireEvent.click(screen.getByRole('button', { name: 'Próxima semana' }))
    await screen.findByText('30 de nov. a 6 de dez. de 2026')
    fireEvent.click(screen.getByRole('button', { name: 'Esta semana' }))

    expect(await screen.findByText('23 a 29 de nov. de 2026')).toBeTruthy()
  })

  it('o nome do paciente (botão) abre o detalhe', async () => {
    renderAgenda({ desktop: true })

    fireEvent.click(await screen.findByRole('button', { name: 'Maria Silva' }))

    expect(await screen.findByRole('dialog', { name: 'Maria Silva' })).toBeTruthy()
  })
})

describe('Detalhe da consulta', () => {
  async function openDetail(props) {
    const page = renderAgenda(props)
    fireEvent.click(await screen.findByRole('button', { name: /Maria Silva.*Abrir detalhes/ }))
    return { ...page, dialog: await screen.findByRole('dialog', { name: 'Maria Silva' }) }
  }

  it('abre com os dados já em memória (sem esqueleto), com contato e as ações permitidas', async () => {
    const { dialog } = await openDetail({})

    expect(within(dialog).queryByText('Carregando a consulta')).toBeNull()
    expect(within(dialog).getByText('Terça-feira, 24 de novembro, 18:00 às 19:00')).toBeTruthy()
    expect(within(dialog).getByRole('link', { name: 'Ligar' }).getAttribute('href')).toBe('tel:+5583988081231')
    expect(within(dialog).getByRole('link', { name: 'WhatsApp (abre em nova aba)' }).getAttribute('href')).toBe(
      'https://wa.me/5583988081231',
    )
    expect(within(dialog).getByRole('button', { name: 'Confirmar' })).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: 'Recusar' })).toBeTruthy()
  })

  it('só mostra as ações que a API permitiu para esta consulta e este perfil', async () => {
    const { dialog } = await openDetail({
      staff: RECEPTION,
      list: [appointment({ status: 'CONFIRMED', startsAt: '2026-11-24T12:00:00.000Z', endsAt: '2026-11-24T13:00:00.000Z', allowedActions: ['complete', 'noShow'] })],
    })

    expect(within(dialog).getAllByRole('button').map((button) => button.getAttribute('aria-label') ?? button.textContent)).toEqual([
      'Fechar',
      'Compareceu',
      'Faltou',
    ])
    expect(within(dialog).queryByRole('button', { name: 'Cancelar consulta' })).toBeNull()
  })

  it('confirmar: diálogo, chamada, consulta nova na folha, aviso de resultado e lista recarregada', async () => {
    let confirmed = false
    const { api, dialog } = await openDetail({
      routes: {
        [APPOINTMENTS]: () =>
          json({ data: { appointments: [appointment({ status: confirmed ? 'CONFIRMED' : 'REQUESTED', allowedActions: confirmed ? ['cancel'] : ['confirm', 'decline'] })] } }),
        'POST /api/admin/appointments/a1/confirm': () => {
          confirmed = true
          return json({ data: { appointment: appointment({ status: 'CONFIRMED', allowedActions: ['cancel'] }) } })
        },
      },
    })

    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar' }))
    const confirm = screen.getByRole('dialog', { name: 'Confirmar este pedido?' })
    fireEvent.click(within(confirm).getByRole('button', { name: 'Confirmar pedido' }))

    expect(await within(dialog).findByText('Pedido de Maria Silva confirmado.')).toBeTruthy()
    expect(within(dialog).getByText('Confirmada')).toBeTruthy()
    expect(within(dialog).queryByRole('button', { name: 'Confirmar' })).toBeNull()
    await waitFor(() => expect(api.callsTo(APPOINTMENTS).length).toBeGreaterThanOrEqual(2))
  })

  it('409: avisa "Esta consulta foi atualizada por outra pessoa.", dá o foco ao aviso e recarrega a consulta', async () => {
    let fresh = false
    const { dialog } = await openDetail({
      routes: {
        'POST /api/admin/appointments/a1/confirm': () => apiError(409, 'INVALID_TRANSITION'),
        'GET /api/admin/appointments/a1': () => {
          fresh = true
          return json({ data: { appointment: appointment({ status: 'DECLINED', allowedActions: [] }) } })
        },
      },
    })

    fireEvent.click(within(dialog).getByRole('button', { name: 'Confirmar' }))
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Confirmar este pedido?' })).getByRole('button', { name: 'Confirmar pedido' }))

    const notice = await within(dialog).findByText('Esta consulta foi atualizada por outra pessoa.')
    await waitFor(() => expect(fresh).toBe(true))
    expect(await within(dialog).findByText('Recusada')).toBeTruthy()
    expect(within(dialog).getByText('Esta consulta foi atualizada por outra pessoa.')).toBe(notice)
    expect(within(dialog).queryByRole('button', { name: 'Confirmar' })).toBeNull()
  })

  it('sem conexão, os botões que gravam ficam desabilitados', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    const { dialog } = await openDetail({})

    expect(within(dialog).getByRole('button', { name: 'Confirmar' }).hasAttribute('disabled')).toBe(true)
    expect(within(dialog).getByRole('button', { name: 'Recusar' }).hasAttribute('disabled')).toBe(true)
  })

  it('fechar a folha esvazia o endereço do ?consulta', async () => {
    const { router, dialog } = await openDetail({ entry: '/agenda?consulta=a1' })

    fireEvent.click(within(dialog).getByRole('button', { name: 'Fechar' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(router.state.location.search).toBe('')
  })
})

describe('Link direto para uma consulta', () => {
  it('?consulta=<id> abre a folha, com esqueleto enquanto busca, e o aviso de "Consulta registrada."', async () => {
    renderAgenda({
      entry: { pathname: '/agenda', search: '?consulta=a1', state: { notice: 'created' } },
      routes: { 'GET /api/admin/appointments/a1': () => json({ data: { appointment: appointment() } }) },
    })

    expect(await screen.findByText('Carregando a consulta')).toBeTruthy()
    const dialog = await screen.findByRole('dialog', { name: 'Maria Silva' })
    expect(within(dialog).getByText('Consulta registrada.')).toBeTruthy()
  })

  it('o aviso da recepção é "Enviada para a aprovação da proprietária."', async () => {
    renderAgenda({
      staff: RECEPTION,
      entry: { pathname: '/agenda', search: '?consulta=a1', state: { notice: 'sent' } },
      routes: { 'GET /api/admin/appointments/a1': () => json({ data: { appointment: appointment() } }) },
    })

    expect(await screen.findByText('Enviada para a aprovação da proprietária.')).toBeTruthy()
  })

  it('consulta que não carrega: erro com "Tentar novamente"', async () => {
    renderAgenda({
      entry: '/agenda?consulta=a1',
      routes: { 'GET /api/admin/appointments/a1': () => apiError(404, 'NOT_FOUND') },
    })

    expect(await screen.findByText('Não foi possível carregar a consulta.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeTruthy()
  })
})

describe('Agenda e dinheiro', () => {
  it('nenhum valor aparece, nem se a resposta trouxer campos de dinheiro', async () => {
    renderAgenda({ list: [{ ...appointment(), amountCents: 987654, priceCents: 1000, income: { amountCents: 987654 } }] })
    fireEvent.click(await screen.findByRole('button', { name: /Maria Silva.*Abrir detalhes/ }))
    await screen.findByRole('dialog')

    expect(document.body.textContent).not.toMatch(/987654|9\.876|R\$|1000/)
  })
})

describe('Agenda: recarregar depois de agir mantém a lista na tela', () => {
  it.each([
    ['no celular', false],
    ['no desktop', true],
  ])('%s: durante o recarregamento a lista segue montada, com aria-busy e sem esqueleto', async (_where, desktop) => {
    const started = appointment({
      status: 'CONFIRMED',
      startsAt: '2026-11-24T12:00:00.000Z',
      endsAt: '2026-11-24T13:00:00.000Z',
      allowedActions: ['complete', 'noShow'],
    })
    let calls = 0
    let release
    renderAgenda({
      staff: RECEPTION,
      desktop,
      routes: {
        [APPOINTMENTS]: () => {
          calls += 1
          const answer = () => json({ data: { timeZone: 'America/Fortaleza', appointments: [{ ...started, status: 'NO_SHOW', allowedActions: [] }] } })

          return calls === 1
            ? json({ data: { timeZone: 'America/Fortaleza', appointments: [started] } })
            : new Promise((resolve) => (release = () => resolve(answer())))
        },
        'POST /api/admin/appointments/a1/no-show': () => json({ data: { appointment: { ...started, status: 'NO_SHOW', allowedActions: [] } } }),
      },
    })
    const row = (await screen.findAllByRole('button', { name: desktop ? 'Maria Silva' : /Maria Silva.*Abrir detalhes/ }))[0]
    fireEvent.click(row)
    const sheet = await screen.findByRole('dialog', { name: 'Maria Silva' })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Faltou' }))
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Marcar falta?' })).getByRole('button', { name: 'Marcar falta' }))

    await waitFor(() => expect(calls).toBe(2))
    expect(row.isConnected).toBe(true)
    expect(document.querySelector('.agenda-page [aria-busy="true"]')).not.toBeNull()
    expect(document.querySelectorAll('.skeleton')).toHaveLength(0)

    await act(async () => release())

    await waitFor(() => expect(document.querySelector('.agenda-page [aria-busy="true"]')).toBeNull())
  })
})
