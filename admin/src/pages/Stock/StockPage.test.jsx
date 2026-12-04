// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOW, renderRoute, stubDialog, unstubDialog } from '../../test/agenda.jsx'
import { apiError, json, OWNER, RECEPTION, stubApi } from '../../test/api.js'
import { StockPage } from './StockPage.jsx'

const LIST = 'GET /api/admin/stock/items'
const CREATE = 'POST /api/admin/stock/items'
const UPDATE = 'PATCH /api/admin/stock/items/i1'
const EVENT = 'POST /api/admin/stock/items/i1/events'
const UNDO = 'DELETE /api/admin/stock/events/e1'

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
})

const out = (overrides = {}) => ({
  id: 'i1',
  name: 'Toxina botulínica',
  active: true,
  status: 'OUT',
  lastEvent: { id: 'e1', kind: 'RAN_OUT', occurredAt: '2026-11-12T15:00:00.000Z' },
  ...overrides,
})
const restocked = (overrides = {}) =>
  out({
    id: 'i2',
    name: 'Luvas',
    status: 'IN_STOCK',
    lastEvent: { id: 'e2', kind: 'RESTOCKED', occurredAt: '2026-11-05T15:00:00.000Z' },
    ...overrides,
  })
const empty = (overrides = {}) => out({ id: 'i3', name: 'Seringas', status: 'NO_RECORD', lastEvent: null, ...overrides })

function renderPage(routes = {}, staff = OWNER) {
  const api = stubApi({ [LIST]: () => json({ data: { items: [out(), restocked(), empty()] } }), ...routes })
  renderRoute(<StockPage />, { staff, path: '/estoque' })

  return api
}

const rowOf = (name) => screen.getByRole('heading', { level: 3, name }).closest('li')

describe('lista', () => {
  it('mostra cada item com a situação em texto e a data', async () => {
    renderPage()

    expect(await screen.findByRole('heading', { level: 1, name: 'Estoque' })).toBeTruthy()
    expect(await screen.findByText('Em falta desde 12/11')).toBeTruthy()
    expect(within(rowOf('Luvas')).getByText('Reposto em 05/11')).toBeTruthy()
    expect(within(rowOf('Seringas')).getByText('Sem registro')).toBeTruthy()
  })

  it('"Acabou" fica desabilitado com o item em falta, e o motivo está escrito', async () => {
    renderPage()
    await screen.findByText('Em falta desde 12/11')

    const toxin = rowOf('Toxina botulínica')

    expect(within(toxin).getByRole('button', { name: 'Acabou: Toxina botulínica' }).disabled).toBe(true)
    expect(within(toxin).getByText('Já está em falta.')).toBeTruthy()
    expect(within(toxin).getByRole('button', { name: 'Reposto: Toxina botulínica' }).disabled).toBe(false)
    expect(within(rowOf('Luvas')).getByRole('button', { name: 'Acabou: Luvas' }).disabled).toBe(false)
  })

  it('"Desfazer último registro" só aparece em quem tem registro', async () => {
    renderPage()
    await screen.findByText('Em falta desde 12/11')

    expect(within(rowOf('Luvas')).getByRole('button', { name: 'Desfazer último registro: Luvas' })).toBeTruthy()
    expect(within(rowOf('Seringas')).queryByRole('button', { name: /Desfazer/ })).toBeNull()
  })

  it('sem item nenhum, convida a cadastrar o primeiro', async () => {
    renderPage({ [LIST]: () => json({ data: { items: [] } }) })

    expect(await screen.findByText('Nenhum item cadastrado. Comece pelo primeiro material que a clínica controla.')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Incluir item' })).toHaveLength(2)
  })

  it('só pede os desativados quando a caixa é marcada', async () => {
    const api = renderPage()
    await screen.findByText('Em falta desde 12/11')

    expect(api.callsTo(LIST)[0][0]).toBe('/api/admin/stock/items')

    fireEvent.click(screen.getByRole('checkbox', { name: 'Mostrar itens desativados' }))

    await waitFor(() => expect(api.callsTo(LIST)).toHaveLength(2))
    expect(api.callsTo(LIST)[1][0]).toBe('/api/admin/stock/items?includeInactive=true')
  })

  it('item desativado: mostra "Desativado" e só oferece Editar', async () => {
    renderPage({ [LIST]: () => json({ data: { items: [empty({ active: false })] } }) })
    fireEvent.click(await screen.findByRole('checkbox', { name: 'Mostrar itens desativados' }))

    const row = await screen.findByRole('heading', { level: 3, name: 'Seringas' })

    expect(within(row.closest('li')).getByText('Desativado')).toBeTruthy()
    expect(within(row.closest('li')).queryByRole('button', { name: /Acabou|Reposto/ })).toBeNull()
    expect(within(row.closest('li')).getByRole('button', { name: 'Editar: Seringas' })).toBeTruthy()
  })

  it('erro ao carregar: aviso e "Tentar novamente"', async () => {
    let attempt = 0
    renderPage({ [LIST]: () => (attempt++ === 0 ? apiError(500, 'INTERNAL_ERROR') : json({ data: { items: [out()] } })) })

    expect(await screen.findByText('Não foi possível carregar o estoque.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByText('Em falta desde 12/11')).toBeTruthy()
  })
})

describe('registros', () => {
  it('"Reposto": a linha muda na hora, sem recarregar a lista, e o aviso diz o que foi registrado', async () => {
    const api = renderPage({
      [EVENT]: () =>
        json({ data: { item: out({ status: 'IN_STOCK', lastEvent: { id: 'e9', kind: 'RESTOCKED', occurredAt: '2026-11-24T15:00:00.000Z' } }) } }, { status: 201 }),
    })
    await screen.findByText('Em falta desde 12/11')
    fireEvent.click(within(rowOf('Toxina botulínica')).getByRole('button', { name: 'Reposto: Toxina botulínica' }))

    expect(await screen.findByText('Registrado: Toxina botulínica reposto.')).toBeTruthy()
    expect(JSON.parse(api.callsTo(EVENT)[0][1].body)).toEqual({ kind: 'RESTOCKED' })
    expect(within(rowOf('Toxina botulínica')).getByText('Reposto em 24/11')).toBeTruthy()
    expect(api.callsTo(LIST)).toHaveLength(1)
  })

  it('"Acabou" num item em estoque grava e passa a mostrar "Em falta desde 24/11"', async () => {
    renderPage({
      [LIST]: () => json({ data: { items: [restocked({ id: 'i1' })] } }),
      [EVENT]: () =>
        json({ data: { item: restocked({ id: 'i1', status: 'OUT', lastEvent: { id: 'e5', kind: 'RAN_OUT', occurredAt: '2026-11-24T15:00:00.000Z' } }) } }, { status: 201 }),
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Acabou: Luvas' }))

    expect(await screen.findByText('Em falta desde 24/11')).toBeTruthy()
    expect(screen.getByText('Registrado: Luvas em falta.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Acabou: Luvas' }).disabled).toBe(true)
  })

  it('409 "já está em falta": avisa e recarrega a lista', async () => {
    const api = renderPage({
      [LIST]: () => json({ data: { items: [restocked({ id: 'i1' })] } }),
      [EVENT]: () => apiError(409, 'STOCK_ALREADY_OUT'),
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Acabou: Luvas' }))

    expect(await screen.findByText('Este item já está em falta.')).toBeTruthy()
    await waitFor(() => expect(api.callsTo(LIST)).toHaveLength(2))
  })

  it('falha de rede no registro: aviso de erro e a linha continua como estava', async () => {
    renderPage({
      [LIST]: () => json({ data: { items: [restocked({ id: 'i1' })] } }),
      [EVENT]: () => apiError(500, 'INTERNAL_ERROR'),
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Acabou: Luvas' }))

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(screen.getByText('Reposto em 05/11')).toBeTruthy()
  })

  it('origem recusada (403 FORBIDDEN_ORIGIN): mensagem própria, nunca a de falta de permissão', async () => {
    renderPage({
      [LIST]: () => json({ data: { items: [restocked({ id: 'i1' })] } }),
      [EVENT]: () => apiError(403, 'FORBIDDEN_ORIGIN', 'Origem da requisição não permitida.'),
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Acabou: Luvas' }))

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('Não foi possível confirmar de onde veio o pedido. Recarregue a página e tente de novo.')
    expect(alert.textContent).not.toMatch(/acesso/)
  })

  it('sem conexão, "Acabou", "Reposto", "Editar" e "Incluir item" ficam desabilitados', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderPage()
    await screen.findByText('Em falta desde 12/11')

    expect(screen.getByRole('button', { name: 'Reposto: Luvas' }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Editar: Luvas' }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Incluir item' }).disabled).toBe(true)
    vi.restoreAllMocks()
  })
})

describe('desfazer', () => {
  it('pede confirmação, apaga o último registro e mostra o item como ficou', async () => {
    const api = renderPage({
      [UNDO]: () => json({ data: { item: out({ status: 'NO_RECORD', lastEvent: null }) } }),
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Desfazer último registro: Toxina botulínica' }))

    const dialog = await screen.findByRole('dialog', { name: 'Desfazer o último registro?' })
    expect(dialog.textContent).toContain('Toxina botulínica (Em falta desde 12/11)')
    expect(api.callsTo(UNDO)).toHaveLength(0)

    fireEvent.click(within(dialog).getByRole('button', { name: 'Desfazer registro' }))

    expect(await screen.findByText('Registro desfeito: Toxina botulínica.')).toBeTruthy()
    expect(api.callsTo(UNDO)).toHaveLength(1)
    expect(within(rowOf('Toxina botulínica')).getByText('Sem registro')).toBeTruthy()
  })

  it('409 "não é o último": fecha, avisa e recarrega', async () => {
    const api = renderPage({ [UNDO]: () => apiError(409, 'NOT_LAST_EVENT') })

    fireEvent.click(await screen.findByRole('button', { name: 'Desfazer último registro: Toxina botulínica' }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Desfazer registro' }))

    expect(await screen.findByText('Este já não é o último registro do item. A lista foi atualizada.')).toBeTruthy()
    await waitFor(() => expect(api.callsTo(LIST)).toHaveLength(2))
  })
})

describe('incluir e editar', () => {
  it('inclui um item pelo nome e ele entra na lista, em ordem', async () => {
    const api = renderPage({
      [CREATE]: () => json({ data: { item: empty({ id: 'i9', name: 'Anestésico' }) } }, { status: 201 }),
    })
    await screen.findByText('Em falta desde 12/11')

    fireEvent.click(screen.getAllByRole('button', { name: 'Incluir item' })[0])
    const sheet = await screen.findByRole('dialog', { name: 'Incluir item' })

    expect(within(sheet).queryByRole('checkbox')).toBeNull()

    fireEvent.change(within(sheet).getByLabelText('Nome do item'), { target: { value: '  Anestésico ' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Item incluído: Anestésico.')).toBeTruthy()
    expect(JSON.parse(api.callsTo(CREATE)[0][1].body)).toEqual({ name: 'Anestésico' })
    const names = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)
    expect(names).toEqual(['Anestésico', 'Luvas', 'Seringas', 'Toxina botulínica'])
  })

  it('nome vazio: o erro aparece no campo e nada é enviado', async () => {
    const api = renderPage()
    await screen.findByText('Em falta desde 12/11')

    fireEvent.click(screen.getAllByRole('button', { name: 'Incluir item' })[0])
    const sheet = await screen.findByRole('dialog', { name: 'Incluir item' })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    expect(await within(sheet).findByText('Digite o nome do item.')).toBeTruthy()
    expect(api.callsTo(CREATE)).toHaveLength(0)
  })

  it('nome repetido (409): o erro aparece no campo e a folha continua aberta', async () => {
    renderPage({ [CREATE]: () => apiError(409, 'STOCK_ITEM_EXISTS') })
    await screen.findByText('Em falta desde 12/11')

    fireEvent.click(screen.getAllByRole('button', { name: 'Incluir item' })[0])
    const sheet = await screen.findByRole('dialog', { name: 'Incluir item' })
    fireEvent.change(within(sheet).getByLabelText('Nome do item'), { target: { value: 'Luvas' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    expect(await within(sheet).findByText('Já existe um item com este nome.')).toBeTruthy()
    expect(screen.getByRole('dialog', { name: 'Incluir item' })).toBeTruthy()
  })

  it('edita o nome e desativa: manda só o que mudou', async () => {
    const api = renderPage({
      [UPDATE]: () => json({ data: { item: out({ active: false }) } }),
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Editar: Toxina botulínica' }))
    const sheet = await screen.findByRole('dialog', { name: 'Editar item' })

    expect(within(sheet).getByLabelText('Nome do item').value).toBe('Toxina botulínica')
    expect(within(sheet).getByRole('checkbox', { name: 'Item ativo' }).checked).toBe(true)

    fireEvent.click(within(sheet).getByRole('checkbox', { name: 'Item ativo' }))
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Item atualizado: Toxina botulínica.')).toBeTruthy()
    expect(JSON.parse(api.callsTo(UPDATE)[0][1].body)).toEqual({ active: false })
    // O item desativado some da lista (a caixa dos desativados está desmarcada).
    await waitFor(() => expect(screen.queryByRole('heading', { level: 3, name: 'Toxina botulínica' })).toBeNull())
  })

  it('salvar sem mudar nada só fecha a folha, sem chamar a API', async () => {
    const api = renderPage()

    fireEvent.click(await screen.findByRole('button', { name: 'Editar: Luvas' }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Editar item' })).getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(api.callsTo(UPDATE)).toHaveLength(0)
  })
})

describe('recepção', () => {
  it('faz tudo do estoque, e nenhum valor aparece, mesmo que a resposta traga', async () => {
    renderPage(
      { [LIST]: () => json({ data: { items: [{ ...out(), priceCents: 987654, quantity: 5 }] } }) },
      RECEPTION,
    )

    expect(await screen.findByText('Em falta desde 12/11')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Reposto: Toxina botulínica' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Incluir item' })).toBeTruthy()
    expect(document.body.textContent).not.toMatch(/R\$|987654|9\.876/)
  })
})

describe('grade de cartões', () => {
  it('as linhas ficam na grade, com a mesma altura em cada linha de cartões', async () => {
    renderPage()

    expect(document.querySelector('.stock-page__skeletons').className).toBe('stock-page__skeletons card-grid card-grid--even')
    await screen.findByText('Em falta desde 12/11')

    expect(document.querySelector('.stock-page__list').className).toBe('stock-page__list card-grid card-grid--even')
    expect(screen.getAllByRole('listitem')).toHaveLength(3)
  })

  it('o estado vazio fica fora da grade, na largura toda', async () => {
    renderPage({ [LIST]: () => json({ data: { items: [] } }) })
    await screen.findByText(/Nenhum item cadastrado/)

    expect(document.querySelector('.card-grid')).toBeNull()
  })
})
