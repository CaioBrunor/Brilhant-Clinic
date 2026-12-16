// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiError, json, noContent, OWNER, RECEPTION, stubApi } from '../../test/api.js'
import { appointment, block, NOW, renderRoute, stubDialog, unstubDialog } from '../../test/agenda.jsx'
import { BlocksPage } from './BlocksPage.jsx'

const BLOCKS = 'GET /api/admin/blocks'
const PROFESSIONALS = 'GET /api/admin/professionals'
const CREATE = 'POST /api/admin/blocks'

beforeAll(stubDialog)
afterAll(unstubDialog)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

// Hoje é 24/11/2026, 12:00 na clínica. Este bloqueio é de amanhã, 12:00 às 14:00.
const tomorrow = (overrides = {}) =>
  block({ id: 'k1', startsAt: '2026-11-25T15:00:00.000Z', endsAt: '2026-11-25T17:00:00.000Z', ...overrides })
const later = (overrides = {}) =>
  block({ id: 'k2', startsAt: '2026-11-27T03:00:00.000Z', endsAt: '2026-11-29T03:00:00.000Z', allDay: true, reason: 'Feriado', ...overrides })
const past = block({ id: 'k0', startsAt: '2026-11-20T15:00:00.000Z', endsAt: '2026-11-20T17:00:00.000Z', reason: 'Já passou' })

function renderBlocks({ staff = OWNER, list = [tomorrow()], routes = {} } = {}) {
  const api = stubApi({
    [BLOCKS]: () => json({ data: { blocks: list } }),
    [PROFESSIONALS]: () => json({ data: { professionals: [{ id: 'p1', name: 'Brunna Emanuelly' }] } }),
    ...routes,
  })
  renderRoute(<BlocksPage />, { staff, path: '/bloqueios' })

  return { api }
}

const openForm = async () => {
  fireEvent.click(screen.getByRole('button', { name: 'Novo bloqueio' }))
  return screen.findByRole('dialog', { name: 'Novo bloqueio' })
}

describe('Bloqueios: lista', () => {
  it('mostra os bloqueios futuros, do mais próximo ao mais distante, com data, horário e motivo', async () => {
    renderBlocks({ list: [later(), past, tomorrow()] })

    expect(await screen.findByText('Bloqueado das 12:00 às 14:00')).toBeTruthy()
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(2)
    expect(items[0].textContent).toContain('qua., 25 de nov.')
    expect(items[0].textContent).toContain('Almoço')
    expect(items[1].textContent).toContain('sex., 27 de nov. a sáb., 28 de nov.')
    expect(items[1].textContent).toContain('Dia inteiro bloqueado')
    expect(screen.queryByText('Já passou')).toBeNull()
    expect(screen.getByRole('heading', { level: 1, name: 'Bloqueios' })).toBeTruthy()
  })

  it('pede os próximos 62 dias, contando hoje e o último dia (a API conta as duas pontas)', async () => {
    const { api } = renderBlocks()
    await screen.findByText('Bloqueado das 12:00 às 14:00')

    // De 24/11 a 24/01 são 62 dias contando as duas pontas; 24/11 a 25/01 seriam 63 e a API responde 422.
    expect(new URL(api.callsTo(BLOCKS)[0][0], 'http://x').search).toBe('?from=2026-11-24&to=2027-01-24')
  })

  it('vazio: "Nenhum bloqueio futuro." e o botão para criar', async () => {
    renderBlocks({ list: [] })

    expect(await screen.findByText('Nenhum bloqueio futuro.')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Novo bloqueio' }).length).toBeGreaterThanOrEqual(1)
  })

  it('carregando: avisa o que carrega e mostra esqueletos', () => {
    renderBlocks({ routes: { [BLOCKS]: () => new Promise(() => {}) } })

    expect(screen.getByText('Carregando os bloqueios')).toBeTruthy()
    expect(document.querySelectorAll('.skeleton').length).toBeGreaterThan(0)
  })

  it('erro: aviso e "Tentar novamente"', async () => {
    let fail = true
    renderBlocks({ routes: { [BLOCKS]: () => (fail ? apiError(500, 'INTERNAL_ERROR') : json({ data: { blocks: [] } })) } })

    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível carregar os bloqueios.')
    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByText('Nenhum bloqueio futuro.')).toBeTruthy()
  })

  it('o motivo é só texto: HTML digitado não vira marcação', async () => {
    renderBlocks({ list: [tomorrow({ reason: '<img src=x onerror=alert(1)>' })] })

    expect(await screen.findByText('<img src=x onerror=alert(1)>')).toBeTruthy()
    expect(document.querySelector('img')).toBeNull()
  })
})

describe('Bloqueios: criar', () => {
  it('abre a folha de formulário com o foco no primeiro campo e o aviso de uso interno', async () => {
    renderBlocks()
    await screen.findByText('Bloqueado das 12:00 às 14:00')

    const dialog = await openForm()

    expect(within(dialog).getByRole('group', { name: 'Tipo de bloqueio' })).toBeTruthy()
    expect(within(dialog).getByRole('radio', { name: 'Dia inteiro' }).checked).toBe(true)
    expect(within(dialog).getByText('Opcional. Uso interno. Não escreva dados de saúde.')).toBeTruthy()
    expect(within(dialog).getByText('0/200')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole('radio', { name: 'Dia inteiro' })))
  })

  it('dia inteiro: envia de/até e o motivo, fecha a folha, avisa e recarrega a lista', async () => {
    let created = false
    const { api } = renderBlocks({
      routes: {
        [BLOCKS]: () => json({ data: { blocks: created ? [tomorrow(), later()] : [tomorrow()] } }),
        [CREATE]: () => {
          created = true
          return json({ data: { block: later(), conflicts: [] } }, { status: 201 })
        },
      },
    })
    await screen.findByText('Bloqueado das 12:00 às 14:00')
    const dialog = await openForm()

    fireEvent.change(within(dialog).getByLabelText('De'), { target: { value: '2026-11-27' } })
    fireEvent.change(within(dialog).getByLabelText('Até'), { target: { value: '2026-11-28' } })
    fireEvent.change(within(dialog).getByLabelText('Motivo'), { target: { value: ' Feriado ' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Criar bloqueio' }))

    expect(await screen.findByText('Bloqueio criado.')).toBeTruthy()
    expect(JSON.parse(api.callsTo(CREATE)[0][1].body)).toEqual({
      professionalId: 'p1',
      fromDate: '2026-11-27',
      toDate: '2026-11-28',
      reason: 'Feriado',
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await screen.findByText('Feriado')).toBeTruthy()
  })

  it('período: envia a data (um dia só) e as horas', async () => {
    const { api } = renderBlocks({
      routes: { [CREATE]: () => json({ data: { block: tomorrow(), conflicts: [] } }, { status: 201 }) },
    })
    await screen.findByText('Bloqueado das 12:00 às 14:00')
    const dialog = await openForm()

    fireEvent.click(within(dialog).getByRole('radio', { name: 'Período' }))
    fireEvent.change(within(dialog).getByLabelText('Data'), { target: { value: '2026-11-25' } })
    const [startHour, endHour] = within(dialog).getAllByLabelText('Hora')
    const [startMinute, endMinute] = within(dialog).getAllByLabelText('Minutos')
    fireEvent.change(startHour, { target: { value: '12' } })
    fireEvent.change(startMinute, { target: { value: '00' } })
    fireEvent.change(endHour, { target: { value: '14' } })
    fireEvent.change(endMinute, { target: { value: '30' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Criar bloqueio' }))

    await waitFor(() => expect(api.callsTo(CREATE)).toHaveLength(1))
    expect(JSON.parse(api.callsTo(CREATE)[0][1].body)).toEqual({
      professionalId: 'p1',
      fromDate: '2026-11-25',
      toDate: '2026-11-25',
      startTime: '12:00',
      endTime: '14:30',
    })
  })

  it('com consultas no período: aviso fixo com a lista, os contatos e o botão Fechar', async () => {
    renderBlocks({
      routes: {
        [CREATE]: () =>
          json(
            {
              data: {
                block: tomorrow(),
                conflicts: [
                  appointment({ id: 'c1', status: 'CONFIRMED', startsAt: '2026-11-25T15:00:00.000Z', endsAt: '2026-11-25T16:00:00.000Z' }),
                  appointment({ id: 'c2', status: 'REQUESTED', startsAt: '2026-11-25T16:00:00.000Z', endsAt: '2026-11-25T17:00:00.000Z', patient: { type: 'GUEST', name: 'Joana Lima', phone: '+5583911112222' } }),
                ],
              },
            },
            { status: 201 },
          ),
      },
    })
    await screen.findByText('Bloqueado das 12:00 às 14:00')
    const dialog = await openForm()
    fireEvent.change(within(dialog).getByLabelText('De'), { target: { value: '2026-11-25' } })
    fireEvent.change(within(dialog).getByLabelText('Até'), { target: { value: '2026-11-25' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Criar bloqueio' }))

    const notice = (await screen.findByText('Bloqueio criado. Há 2 consultas neste período. Fale com os pacientes.')).closest('.notice')
    expect(within(notice).getByText('Maria Silva')).toBeTruthy()
    expect(within(notice).getByText('Joana Lima')).toBeTruthy()
    expect(within(notice).getByText('(83) 98808-1231')).toBeTruthy()
    expect(within(notice).getAllByRole('link', { name: 'Ligar' })).toHaveLength(2)
    expect(within(notice).getAllByRole('link', { name: 'WhatsApp (abre em nova aba)' })).toHaveLength(2)

    fireEvent.click(within(notice).getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByText(/Fale com os pacientes/)).toBeNull()
  })

  it('valida antes de enviar: dia final antes do inicial, e horário final antes do inicial', async () => {
    const { api } = renderBlocks()
    await screen.findByText('Bloqueado das 12:00 às 14:00')
    const dialog = await openForm()

    fireEvent.change(within(dialog).getByLabelText('De'), { target: { value: '2026-11-27' } })
    fireEvent.change(within(dialog).getByLabelText('Até'), { target: { value: '2026-11-26' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Criar bloqueio' }))
    expect(await within(dialog).findByText('A data final não pode ser antes da inicial.')).toBeTruthy()

    fireEvent.click(within(dialog).getByRole('radio', { name: 'Período' }))
    fireEvent.change(within(dialog).getByLabelText('Data'), { target: { value: '2026-11-27' } })
    const [startHour, endHour] = within(dialog).getAllByLabelText('Hora')
    const [startMinute, endMinute] = within(dialog).getAllByLabelText('Minutos')
    fireEvent.change(startHour, { target: { value: '14' } })
    fireEvent.change(startMinute, { target: { value: '00' } })
    fireEvent.change(endHour, { target: { value: '12' } })
    fireEvent.change(endMinute, { target: { value: '00' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Criar bloqueio' }))

    expect(await within(dialog).findByText('O horário final precisa ser depois do inicial.')).toBeTruthy()
    expect(api.callsTo(CREATE)).toHaveLength(0)
  })

  it('erro do servidor fica na folha, que continua aberta e preenchida', async () => {
    renderBlocks({ routes: { [CREATE]: () => apiError(403, 'FORBIDDEN') } })
    await screen.findByText('Bloqueado das 12:00 às 14:00')
    const dialog = await openForm()
    fireEvent.change(within(dialog).getByLabelText('Motivo'), { target: { value: 'Curso' } })

    fireEvent.click(within(dialog).getByRole('button', { name: 'Criar bloqueio' }))

    expect((await within(dialog).findByRole('alert')).textContent).toBe('Você não tem permissão para esta ação.')
    expect(within(dialog).getByLabelText('Motivo').value).toBe('Curso')
  })

  it('a recepção também cria bloqueios', async () => {
    renderBlocks({ staff: RECEPTION, routes: { [CREATE]: () => json({ data: { block: tomorrow(), conflicts: [] } }, { status: 201 }) } })
    await screen.findByText('Bloqueado das 12:00 às 14:00')

    expect(screen.getByRole('button', { name: 'Novo bloqueio' })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /^Apagar/ }).length).toBe(1)
  })

  it('sem conexão, "Criar bloqueio" fica desabilitado', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    renderBlocks()
    await screen.findByText('Bloqueado das 12:00 às 14:00')
    const dialog = await openForm()

    expect(within(dialog).getByRole('button', { name: 'Criar bloqueio' }).hasAttribute('disabled')).toBe(true)
  })
})

describe('Bloqueios: apagar', () => {
  it('pede confirmação (ação difícil de desfazer), apaga, avisa e recarrega', async () => {
    let deleted = false
    const { api } = renderBlocks({
      routes: {
        [BLOCKS]: () => json({ data: { blocks: deleted ? [] : [tomorrow()] } }),
        'DELETE /api/admin/blocks/k1': () => {
          deleted = true
          return noContent()
        },
      },
    })
    await screen.findByText('Bloqueado das 12:00 às 14:00')

    fireEvent.click(screen.getByRole('button', { name: /^Apagar o bloqueio/ }))
    const dialog = screen.getByRole('dialog', { name: 'Apagar este bloqueio?' })
    expect(within(dialog).getByRole('button', { name: 'Voltar' }).classList.contains('button--primary')).toBe(true)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Apagar bloqueio' }))

    expect(await screen.findByText('Bloqueio apagado. O horário voltou para a agenda.')).toBeTruthy()
    expect(await screen.findByText('Nenhum bloqueio futuro.')).toBeTruthy()
    expect(api.callsTo('DELETE /api/admin/blocks/k1')).toHaveLength(1)
  })

  it('"Voltar" não apaga nada', async () => {
    const { api } = renderBlocks()
    await screen.findByText('Bloqueado das 12:00 às 14:00')

    fireEvent.click(screen.getByRole('button', { name: /^Apagar o bloqueio/ }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Voltar' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(api.callsTo('DELETE /api/admin/blocks/k1')).toHaveLength(0)
  })

  it('404 (já apagado por outra pessoa): avisa e recarrega a lista', async () => {
    renderBlocks({ routes: { 'DELETE /api/admin/blocks/k1': () => apiError(404, 'NOT_FOUND') } })
    await screen.findByText('Bloqueado das 12:00 às 14:00')

    fireEvent.click(screen.getByRole('button', { name: /^Apagar o bloqueio/ }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Apagar bloqueio' }))

    expect(await screen.findByText('Este bloqueio já não existe. A lista foi atualizada.')).toBeTruthy()
  })

  it('sem conexão, "Apagar" fica desabilitado', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    renderBlocks()
    await screen.findByText('Bloqueado das 12:00 às 14:00')

    expect(screen.getByRole('button', { name: /^Apagar o bloqueio/ }).hasAttribute('disabled')).toBe(true)
  })
})

describe('Bloqueios: grade de cartões', () => {
  it('a lista e os esqueletos usam a grade, com a mesma altura na linha', async () => {
    renderBlocks({ list: [later(), tomorrow()] })
    expect(document.querySelector('.blocks-page__list').className).toBe('blocks-page__list card-grid card-grid--even')

    await screen.findByText('Bloqueado das 12:00 às 14:00')

    expect(document.querySelector('.blocks-page__list').className).toBe('blocks-page__list card-grid card-grid--even')
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })
})

describe('Bloqueios: foco e lista depois de agir', () => {
  it('criar: a folha some e o foco volta ao botão "Novo bloqueio"', async () => {
    renderBlocks({ routes: { [CREATE]: () => json({ data: { block: later(), conflicts: [] } }, { status: 201 }) } })
    await screen.findByText('Bloqueado das 12:00 às 14:00')
    const open = screen.getByRole('button', { name: 'Novo bloqueio' })
    open.focus()
    const dialog = await openForm()
    fireEvent.change(within(dialog).getByLabelText('De'), { target: { value: '2026-11-27' } })
    fireEvent.change(within(dialog).getByLabelText('Até'), { target: { value: '2026-11-28' } })
    // O foco estava num campo da folha; sem ela, o jsdom o deixa no <body>.
    within(dialog).getByLabelText('Motivo').focus()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Criar bloqueio' }))

    expect(await screen.findByText('Bloqueio criado.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(open))
  })

  it('apagar: a lista recarrega sem esqueleto (aria-busy) e, sem o botão "Apagar", o foco vai ao título', async () => {
    let deleted = false
    let release
    renderBlocks({
      routes: {
        [BLOCKS]: () =>
          deleted
            ? new Promise((resolve) => (release = () => resolve(json({ data: { blocks: [later()] } }))))
            : json({ data: { blocks: [tomorrow(), later()] } }),
        'DELETE /api/admin/blocks/k1': () => {
          deleted = true
          return noContent()
        },
      },
    })
    await screen.findByText('Bloqueado das 12:00 às 14:00')
    const remove = screen.getAllByRole('button', { name: /^Apagar o bloqueio/ })[0]
    remove.focus()

    fireEvent.click(remove)
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Apagar bloqueio' }))

    expect(await screen.findByText('Bloqueio apagado. O horário voltou para a agenda.')).toBeTruthy()
    await waitFor(() => expect(release).toBeTypeOf('function'))
    expect(remove.isConnected).toBe(true)
    expect(screen.getByRole('list').getAttribute('aria-busy')).toBe('true')
    expect(document.querySelectorAll('.skeleton')).toHaveLength(0)

    await act(async () => release())

    await waitFor(() => expect(remove.isConnected).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Bloqueios' })))
  })
})
