// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOW, renderRoute, stubDialog, unstubDialog } from '../../test/agenda.jsx'
import { apiError, json, OWNER, RECEPTION, stubApi } from '../../test/api.js'
import { outOfStock, stockItem, toCheck } from '../../test/stock.js'
import { StockPage } from './StockPage.jsx'

// Estoque com quantidade (docs/design-painel-administrativo.md, 7.9.2; docs/painel-administrativo.md, seção 18).
const LIST = 'GET /api/admin/stock/items'
const SERVICES = 'GET /api/admin/services'
const RESTOCK = 'POST /api/admin/stock/items/i1/restocks'
const CORRECT = 'POST /api/admin/stock/items/i1/corrections'
const MOVEMENTS = 'GET /api/admin/stock/items/i1/movements'
const CANARY = 987653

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

const acid = (overrides = {}) =>
  stockItem({ id: 'i1', name: 'Ácido hialurônico', usage: [{ serviceId: 'sv1', serviceName: 'Preenchimento labial', perAppointment: 1 }], ...overrides })
const botox = (overrides = {}) => outOfStock({ id: 'i2', name: 'Toxina botulínica', unit: 'ampola', unitPriceCents: 30000, ...overrides })
const old = (overrides = {}) => toCheck({ id: 'i3', name: 'Seringas', unit: 'seringa', unitPriceCents: null, ...overrides })

const services = () =>
  json({
    data: {
      services: [
        { id: 'sv1', name: 'Preenchimento labial', category: 'FACIAL_HARMONIZATION', durationMinutes: 60, active: true },
        { id: 'sv2', name: 'Botox', category: 'FACIAL_HARMONIZATION', durationMinutes: 60, active: true },
        { id: 'sv9', name: 'Procedimento antigo', category: 'DENTISTRY', durationMinutes: 60, active: false },
      ],
    },
  })

function renderPage(items = [acid(), botox(), old()], { staff = OWNER, routes = {} } = {}) {
  const api = stubApi({ [LIST]: () => json({ data: { items } }), [SERVICES]: services, ...routes })
  renderRoute(<StockPage />, { staff, path: '/estoque' })

  return api
}

const rowOf = (name) => screen.getByRole('heading', { level: 3, name }).closest('li')
const ready = () => screen.findByRole('heading', { level: 3, name: 'Ácido hialurônico' })
const quantityOf = (name) => rowOf(name).querySelector('.stock-row__quantity')?.textContent
const bodyOf = (api, key) => JSON.parse(api.callsTo(key).at(-1)[1].body)

describe('a lista: quantidade, chips e ordem', () => {
  it('a quantidade é a informação principal, com a unidade no plural certo', async () => {
    renderPage([acid({ quantity: 1 }), botox(), old()])
    await ready()

    expect(quantityOf('Ácido hialurônico')).toBe('1 frasco')
    expect(quantityOf('Toxina botulínica')).toBe('0 ampolas')
    expect(quantityOf('Seringas')).toBeUndefined()
    expect(within(rowOf('Seringas')).getByText('Quantidade a conferir')).toBeTruthy()
  })

  it('"Em falta" e "Conferir quantidade" são chips com texto e ícone', async () => {
    renderPage()
    await ready()

    expect(within(rowOf('Toxina botulínica')).getByText('Em falta')).toBeTruthy()
    expect(within(rowOf('Seringas')).getByText('Conferir quantidade')).toBeTruthy()
    expect(within(rowOf('Ácido hialurônico')).queryByText('Em falta')).toBeNull()
    expect(within(rowOf('Ácido hialurônico')).queryByText('Conferir quantidade')).toBeNull()
  })

  it('a ordem é: conferir quantidade, em falta, e os demais; cada grupo por nome', async () => {
    renderPage([acid(), botox(), old(), stockItem({ id: 'i4', name: 'Agulha' }), outOfStock({ id: 'i5', name: 'Bisturi' })])
    await ready()

    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual([
      'Seringas',
      'Bisturi',
      'Toxina botulínica',
      'Ácido hialurônico',
      'Agulha',
    ])
  })

  it('"Usado em": um procedimento com a quantidade por atendimento; nenhum, a frase de que a quantidade só muda ao repor', async () => {
    renderPage()
    await ready()

    expect(within(rowOf('Ácido hialurônico')).getByText('Usado em: Preenchimento labial (1 frasco por atendimento)')).toBeTruthy()
    expect(
      within(rowOf('Toxina botulínica')).getByText('Não está ligado a nenhum procedimento. A quantidade só muda quando você repõe ou corrige.'),
    ).toBeTruthy()
  })

  it('"Usado em" com mais de dois mostra os dois primeiros e "…e mais N"', async () => {
    const usage = ['A', 'B', 'C', 'D'].map((name, index) => ({ serviceId: `s${index}`, serviceName: name, perAppointment: 1 }))
    renderPage([acid({ usage })])
    await ready()

    expect(within(rowOf('Ácido hialurônico')).getByText(/…e mais 2/)).toBeTruthy()
  })

  it('o produto a conferir não tem "Repor" nem "Corrigir": só "Informar quantidade"', async () => {
    renderPage()
    await ready()
    const row = within(rowOf('Seringas'))

    expect(row.getByRole('button', { name: 'Informar quantidade: Seringas' })).toBeTruthy()
    expect(row.queryByRole('button', { name: /^Repor/ })).toBeNull()
    expect(row.queryByRole('button', { name: /^Corrigir/ })).toBeNull()
  })
})

describe('resumo e aviso do estoque antigo', () => {
  it('a proprietária vê produtos, em falta e o valor do estoque, e quantos ficaram fora da soma', async () => {
    renderPage()
    await ready()
    const summary = screen.getByRole('region', { name: 'Resumo do estoque' })

    expect(within(summary).getByText('Produtos').nextElementSibling.textContent).toBe('3')
    expect(within(summary).getByText('Em falta').closest('div').querySelector('dd').textContent).toBe('1')
    // 49 frascos x R$ 120,00; a toxina (0) soma 0; as seringas (a conferir) ficam de fora.
    expect(within(summary).getByText('Valor do estoque').nextElementSibling.textContent.replace(/\u00a0/g, ' ')).toBe('R$ 5.880,00')
    expect(within(summary).getByText('1 produto sem valor ou sem quantidade conferida não entra na soma.')).toBeTruthy()
  })

  it('a recepção vê só produtos e em falta: nada de valor', async () => {
    renderPage([acid({ unitPriceCents: undefined }), botox({ unitPriceCents: undefined }), old()], { staff: RECEPTION })
    await ready()
    const summary = screen.getByRole('region', { name: 'Resumo do estoque' })

    expect(within(summary).queryByText('Valor do estoque')).toBeNull()
    expect(within(summary).queryByText(/não entra na soma|não entram na soma/)).toBeNull()
  })

  it('o aviso conta os produtos que vieram do estoque antigo, no singular e no plural', async () => {
    renderPage([acid(), old(), old({ id: 'i4', name: 'Gaze' })])

    expect(await screen.findByText('2 produtos vieram do estoque antigo e estão sem quantidade. Toque em “Informar quantidade” em cada um.')).toBeTruthy()

    cleanup()
    renderPage([acid(), old()])

    expect(await screen.findByText('1 produto veio do estoque antigo e está sem quantidade. Toque em “Informar quantidade” nele.')).toBeTruthy()
  })

  it('sem nenhum produto a conferir, não há aviso', async () => {
    renderPage([acid()])
    await ready()

    expect(screen.queryByText(/estoque antigo/)).toBeNull()
  })
})

describe('valor: só para quem tem finance.view', () => {
  it('a proprietária vê o valor unitário e o total, "Valor não informado" e, no produto a conferir, só o unitário', async () => {
    renderPage([acid(), botox({ unitPriceCents: null }), old({ unitPriceCents: 800 })])
    await ready()

    expect(rowOf('Ácido hialurônico').querySelector('.stock-row__price').textContent.replace(/\u00a0/g, ' ')).toBe(
      'Valor unitário R$ 120,00 · Total R$ 5.880,00',
    )
    expect(within(rowOf('Toxina botulínica')).getByText('Valor não informado')).toBeTruthy()
    expect(rowOf('Seringas').querySelector('.stock-row__price').textContent.replace(/\u00a0/g, ' ')).toBe('Valor unitário R$ 8,00')
  })

  it('a recepção não tem a linha, nem o campo, nem o número: mesmo que a API mandasse a chave', async () => {
    const api = renderPage(
      // Uma resposta com o valor (que o servidor não deve mandar para a recepção): a tela não o mostra.
      [acid({ unitPriceCents: CANARY }), botox(), old()],
      { staff: RECEPTION },
    )
    await ready()

    expect(document.body.textContent).not.toMatch(/R\$|Valor unitário|Valor não informado|Valor do estoque|987\.653|987653/)

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar produto' }))
    const sheet = await screen.findByRole('dialog', { name: 'Adicionar produto' })

    expect(within(sheet).queryByLabelText('Valor de cada unidade')).toBeNull()
    expect(sheet.textContent).not.toMatch(/Só a proprietária vê este valor|R\$/)

    fireEvent.change(within(sheet).getByLabelText('Nome do produto'), { target: { value: 'Luvas' } })
    fireEvent.change(within(sheet).getByLabelText('Quantidade que tem agora'), { target: { value: '3' } })
    api.fetchMock.mockClear()
    fireEvent.click(within(sheet).getByRole('button', { name: 'Adicionar produto' }))

    await waitFor(() => expect(api.callsTo('POST /api/admin/stock/items')).toHaveLength(1))
    expect(bodyOf(api, 'POST /api/admin/stock/items')).not.toHaveProperty('unitPriceCents')
  })

  it('a recepção repõe sem o campo de novo valor, e a folha de editar também não o tem', async () => {
    renderPage([acid({ unitPriceCents: undefined })], { staff: RECEPTION })
    await ready()

    fireEvent.click(screen.getByRole('button', { name: 'Repor: Ácido hialurônico' }))
    const restock = await screen.findByRole('dialog', { name: 'Repor: Ácido hialurônico' })
    expect(within(restock).queryByLabelText(/valor/i)).toBeNull()
    fireEvent.click(within(restock).getByRole('button', { name: 'Fechar' }))

    fireEvent.click(screen.getByRole('button', { name: 'Editar: Ácido hialurônico' }))
    const edit = await screen.findByRole('dialog', { name: 'Editar produto' })

    expect(within(edit).queryByLabelText('Valor de cada unidade')).toBeNull()
  })
})

describe('Repor', () => {
  async function openRestock(routes = {}, items) {
    const api = renderPage(items, { routes })
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Repor: Ácido hialurônico' }))

    return { api, sheet: await screen.findByRole('dialog', { name: 'Repor: Ácido hialurônico' }) }
  }

  it('mostra quanto há agora, pede a quantidade que chegou e a prévia diz quantos vão ficar', async () => {
    const { sheet } = await openRestock()

    expect(within(sheet).getByText('Agora há 49 frascos.')).toBeTruthy()
    expect(within(sheet).getByText('Só o que chegou agora. A quantidade é somada ao que já há.')).toBeTruthy()

    fireEvent.change(within(sheet).getByLabelText('Quantidade que chegou'), { target: { value: '50' } })

    // A prévia só aparece depois da pausa de digitação (400 ms).
    expect(await within(sheet).findByText('Vão ficar 99 frascos.')).toBeTruthy()
  })

  it('a proprietária também vê o novo valor, já com o atual; sem mudar o valor, ele não vai', async () => {
    const { api, sheet } = await openRestock({
      [RESTOCK]: () => json({ data: { item: acid({ quantity: 99 }) } }, { status: 201 }),
    })

    expect(within(sheet).getByLabelText('Novo valor de cada unidade (opcional)').value).toBe('120,00')

    fireEvent.change(within(sheet).getByLabelText('Quantidade que chegou'), { target: { value: '50' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Registrar reposição' }))

    await waitFor(() => expect(api.callsTo(RESTOCK)).toHaveLength(1))
    expect(bodyOf(api, RESTOCK)).toEqual({ quantity: 50 })
  })

  it('com o valor mudado, manda o novo valor em centavos', async () => {
    const { api, sheet } = await openRestock({ [RESTOCK]: () => json({ data: { item: acid({ quantity: 99 }) } }, { status: 201 }) })

    fireEvent.change(within(sheet).getByLabelText('Quantidade que chegou'), { target: { value: '50' } })
    fireEvent.change(within(sheet).getByLabelText('Novo valor de cada unidade (opcional)'), { target: { value: '130' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Registrar reposição' }))

    await waitFor(() => expect(api.callsTo(RESTOCK)).toHaveLength(1))
    expect(bodyOf(api, RESTOCK)).toEqual({ quantity: 50, unitPriceCents: 13000 })
  })

  it('o aviso usa a quantidade da RESPOSTA (não a prévia), fecha a folha e atualiza o cartão', async () => {
    const { sheet } = await openRestock({
      // Uma consulta consumiu 1 enquanto a folha estava aberta: a resposta diz 98, não os 99 da prévia.
      [RESTOCK]: () => json({ data: { item: acid({ quantity: 98 }) } }, { status: 201 }),
    })

    fireEvent.change(within(sheet).getByLabelText('Quantidade que chegou'), { target: { value: '50' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Registrar reposição' }))

    expect(await screen.findByText('Reposto: Ácido hialurônico, mais 50. Agora há 98 frascos.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(quantityOf('Ácido hialurônico')).toBe('98 frascos')
  })

  it.each([
    ['', 'Digite a quantidade que chegou.'],
    ['0', 'Digite 1 ou mais.'],
    ['99999', 'O total não pode passar de 99.999.'],
  ])('quantidade "%s": o erro aparece no campo e nada é enviado', async (typed, message) => {
    const { api, sheet } = await openRestock()

    fireEvent.change(within(sheet).getByLabelText('Quantidade que chegou'), { target: { value: typed } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Registrar reposição' }))

    expect(await within(sheet).findByText(message)).toBeTruthy()
    expect(api.callsTo(RESTOCK)).toHaveLength(0)
  })

  it('a máscara deixa só números', async () => {
    const { sheet } = await openRestock()

    fireEvent.change(within(sheet).getByLabelText('Quantidade que chegou'), { target: { value: '5a0b' } })

    expect(within(sheet).getByLabelText('Quantidade que chegou').value).toBe('50')
  })

  it('produto removido por outra pessoa (409): a folha fecha e a página avisa', async () => {
    const { api, sheet } = await openRestock({ [RESTOCK]: () => apiError(409, 'STOCK_ITEM_INACTIVE') })

    fireEvent.change(within(sheet).getByLabelText('Quantidade que chegou'), { target: { value: '5' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Registrar reposição' }))

    expect(await screen.findByText('Este produto foi removido. Restaure-o para registrar de novo.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(api.callsTo(LIST)).toHaveLength(2))
  })
})

describe('Corrigir quantidade', () => {
  async function openCorrect(routes = {}) {
    const api = renderPage(undefined, { routes })
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Corrigir quantidade: Ácido hialurônico' }))

    return { api, sheet: await screen.findByRole('dialog', { name: 'Corrigir quantidade: Ácido hialurônico' }) }
  }

  const choose = (sheet, reason) => fireEvent.click(within(sheet).getByRole('radio', { name: reason }))

  it('diz o que o sistema tem, já vem com a quantidade atual e pede o motivo da lista', async () => {
    const { sheet } = await openCorrect()

    expect(within(sheet).getByText('O sistema diz que há 49 frascos.')).toBeTruthy()
    expect(within(sheet).getByLabelText('Quantidade certa agora').value).toBe('49')
    expect(within(sheet).getAllByRole('radio').map((radio) => radio.closest('label').textContent)).toEqual([
      'Contagem',
      'Perda ou quebra',
      'Descarte',
      'Outro motivo',
    ])
  })

  it('a prévia diz de quanto para quanto, com "a menos" ou "a mais"', async () => {
    const { sheet } = await openCorrect()

    fireEvent.change(within(sheet).getByLabelText('Quantidade certa agora'), { target: { value: '47' } })
    expect(await within(sheet).findByText('Vai de 49 para 47 (2 a menos).')).toBeTruthy()

    fireEvent.change(within(sheet).getByLabelText('Quantidade certa agora'), { target: { value: '50' } })
    expect(await within(sheet).findByText('Vai de 49 para 50 (1 a mais).')).toBeTruthy()
  })

  it('manda a quantidade certa, a que a pessoa VIU e o motivo; avisa com a quantidade da resposta', async () => {
    const { api, sheet } = await openCorrect({ [CORRECT]: () => json({ data: { item: acid({ quantity: 47 }) } }, { status: 201 }) })

    fireEvent.change(within(sheet).getByLabelText('Quantidade certa agora'), { target: { value: '47' } })
    choose(sheet, 'Perda ou quebra')
    fireEvent.click(within(sheet).getByRole('button', { name: 'Corrigir quantidade' }))

    expect(await screen.findByText('Quantidade corrigida: Ácido hialurônico agora tem 47 frascos.')).toBeTruthy()
    expect(bodyOf(api, CORRECT)).toEqual({ quantity: 47, expectedQuantity: 49, reason: 'LOSS' })
    expect(quantityOf('Ácido hialurônico')).toBe('47 frascos')
  })

  it('0 vale; igual à atual e sem motivo têm erro e nada é enviado', async () => {
    const { api, sheet } = await openCorrect({ [CORRECT]: () => json({ data: { item: acid({ quantity: 0, status: 'OUT' }) } }, { status: 201 }) })

    fireEvent.click(within(sheet).getByRole('button', { name: 'Corrigir quantidade' }))
    expect(await within(sheet).findByText('A quantidade é a mesma. Não há nada para corrigir.')).toBeTruthy()
    expect(within(sheet).getByText('Escolha o motivo.')).toBeTruthy()
    expect(api.callsTo(CORRECT)).toHaveLength(0)

    fireEvent.change(within(sheet).getByLabelText('Quantidade certa agora'), { target: { value: '0' } })
    choose(sheet, 'Descarte')
    fireEvent.click(within(sheet).getByRole('button', { name: 'Corrigir quantidade' }))

    await waitFor(() => expect(api.callsTo(CORRECT)).toHaveLength(1))
    expect(bodyOf(api, CORRECT)).toMatchObject({ quantity: 0, reason: 'DISCARD' })
  })

  it('a quantidade mudou enquanto a folha estava aberta (409): fecha, recarrega e avisa', async () => {
    const { api, sheet } = await openCorrect({ [CORRECT]: () => apiError(409, 'STOCK_QUANTITY_CHANGED') })

    fireEvent.change(within(sheet).getByLabelText('Quantidade certa agora'), { target: { value: '47' } })
    choose(sheet, 'Contagem')
    fireEvent.click(within(sheet).getByRole('button', { name: 'Corrigir quantidade' }))

    expect(await screen.findByText('A quantidade mudou enquanto você corrigia. A lista foi atualizada; confira e corrija de novo.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(api.callsTo(LIST)).toHaveLength(2))
  })
})

describe('Informar quantidade (produto que veio do estoque antigo)', () => {
  const INFORM = 'POST /api/admin/stock/items/i3/corrections'

  async function openInform(routes = {}) {
    const api = renderPage(undefined, { routes })
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Informar quantidade: Seringas' }))

    return { api, sheet: await screen.findByRole('dialog', { name: 'Informar quantidade: Seringas' }) }
  }

  it('tem contexto próprio, o campo vazio e nenhum motivo', async () => {
    const { sheet } = await openInform()

    expect(within(sheet).getByText('Este produto veio do estoque antigo, sem quantidade. Conte quanto há agora.')).toBeTruthy()
    expect(within(sheet).getByLabelText('Quantas unidades há agora').value).toBe('')
    expect(within(sheet).queryByRole('radio')).toBeNull()
    expect(within(sheet).getByRole('button', { name: 'Salvar quantidade' })).toBeTruthy()
  })

  it('0 vale e liga a quantidade como conhecida: manda COUNT e a quantidade vista', async () => {
    const { api, sheet } = await openInform({ [INFORM]: () => json({ data: { item: stockItem({ id: 'i3', name: 'Seringas', unit: 'seringa', quantity: 0, status: 'OUT' }) } }, { status: 201 }) })

    fireEvent.change(within(sheet).getByLabelText('Quantas unidades há agora'), { target: { value: '0' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar quantidade' }))

    await waitFor(() => expect(api.callsTo(INFORM)).toHaveLength(1))
    expect(bodyOf(api, INFORM)).toEqual({ quantity: 0, expectedQuantity: 0, reason: 'COUNT' })
    expect(await screen.findByText('Quantidade informada: Seringas tem 0 seringas.')).toBeTruthy()
    // Virou um produto normal: "Em falta", com Repor e Corrigir.
    expect(within(rowOf('Seringas')).getByText('Em falta')).toBeTruthy()
    expect(within(rowOf('Seringas')).getByRole('button', { name: 'Repor: Seringas' })).toBeTruthy()
  })

  it('campo vazio: "Digite a quantidade certa." e nada é enviado', async () => {
    const { api, sheet } = await openInform()

    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar quantidade' }))

    expect(await within(sheet).findByText('Digite a quantidade certa.')).toBeTruthy()
    expect(api.callsTo(INFORM)).toHaveLength(0)
  })
})

describe('Histórico', () => {
  const movement = (overrides = {}) => ({
    id: 'm1',
    kind: 'RESTOCK',
    delta: 50,
    balanceAfter: 99,
    shortfall: null,
    occurredAt: '2026-12-05T17:30:00.000Z',
    serviceName: null,
    reason: null,
    ...overrides,
  })

  async function openHistory(movements) {
    const api = renderPage(undefined, { routes: { [MOVEMENTS]: movements } })
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Histórico: Ácido hialurônico' }))

    return { api, sheet: await screen.findByRole('dialog', { name: 'Histórico: Ácido hialurônico' }) }
  }

  it('lista os movimentos com o sinal em palavra e o saldo, o consumo com o procedimento e nunca o paciente', async () => {
    const { sheet } = await openHistory(() =>
      json({
        data: {
          movements: [
            movement({ id: 'm5', kind: 'CONSUMPTION', delta: -1, balanceAfter: 0, shortfall: 2, serviceName: 'Preenchimento labial', occurredAt: '2026-12-13T14:00:00.000Z' }),
            movement({ id: 'm4', kind: 'CONSUMPTION', delta: -1, balanceAfter: 98, serviceName: 'Preenchimento labial', occurredAt: '2026-12-12T13:00:00.000Z', patientName: 'Maria Silva' }),
            movement({ id: 'm3', kind: 'CORRECTION', delta: -2, balanceAfter: 96, reason: 'COUNT', occurredAt: '2026-12-12T21:00:00.000Z' }),
            movement(),
            movement({ id: 'm0', kind: 'INITIAL', delta: 50, balanceAfter: 50, occurredAt: '2026-11-12T12:10:00.000Z' }),
          ],
        },
      }),
    )

    const lines = (await within(sheet).findAllByRole('listitem')).map((item) => item.textContent)

    expect(lines).toEqual([
      '13/12, 11:00Consumo: menos 1; faltou 2 · Preenchimento labial · Ficaram 0',
      '12/12, 10:00Consumo: menos 1 · Preenchimento labial · Ficaram 98',
      '12/12, 18:00Correção: de 98 para 96 · Contagem',
      '05/12, 14:30Reposição: mais 50 · Ficaram 99',
      '12/11, 09:10Quantidade inicial: 50',
    ])
    expect(sheet.textContent).not.toMatch(/Maria|Silva/)
  })

  it('vazio: explica o que aparece aqui', async () => {
    const { sheet } = await openHistory(() => json({ data: { movements: [] } }))

    expect(await within(sheet).findByText('Ainda não há movimentos. Reposições, consumos dos procedimentos e correções aparecem aqui.')).toBeTruthy()
  })

  it('erro: aviso e "Tentar novamente"', async () => {
    let fails = true
    const { sheet } = await openHistory(() => (fails ? apiError(500, 'INTERNAL_ERROR') : json({ data: { movements: [movement()] } })))

    expect(await within(sheet).findByText('Não foi possível carregar o histórico.')).toBeTruthy()
    fails = false
    fireEvent.click(within(sheet).getByRole('button', { name: 'Tentar novamente' }))

    expect(await within(sheet).findByRole('listitem')).toBeTruthy()
  })
})

describe('Usado nos procedimentos', () => {
  async function openAdd(routes = {}) {
    const api = renderPage(undefined, { routes })
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar produto' }))
    const sheet = await screen.findByRole('dialog', { name: 'Adicionar produto' })
    await within(sheet).findByRole('switch', { name: 'Preenchimento labial' })

    return { api, sheet }
  }

  it('lista só os procedimentos ativos, um interruptor por procedimento', async () => {
    const { sheet } = await openAdd()
    const group = within(sheet).getByRole('group', { name: 'Usado nos procedimentos' })

    expect(within(group).getAllByRole('switch').map((control) => control.closest('label').querySelector('.switch-field__label').textContent)).toEqual([
      'Preenchimento labial',
      'Botox',
    ])
    expect(within(group).queryByText('Procedimento antigo')).toBeNull()
  })

  it('ligar mostra o campo "Quantidade usada por atendimento: {procedimento}", de 1 a 999', async () => {
    const { api, sheet } = await openAdd()

    fireEvent.change(within(sheet).getByLabelText('Nome do produto'), { target: { value: 'Ácido' } })
    fireEvent.change(within(sheet).getByLabelText('Quantidade que tem agora'), { target: { value: '5' } })
    expect(within(sheet).queryByLabelText('Quantidade usada por atendimento: Botox')).toBeNull()

    fireEvent.click(within(sheet).getByRole('switch', { name: 'Botox' }))
    const per = within(sheet).getByLabelText('Quantidade usada por atendimento: Botox')
    expect(per.value).toBe('1')

    fireEvent.change(per, { target: { value: '0' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Adicionar produto' }))

    expect(await within(sheet).findByText('Use de 1 a 999.')).toBeTruthy()
    expect(api.callsTo('POST /api/admin/stock/items')).toHaveLength(0)
  })

  it('desligar guarda o número até a folha fechar', async () => {
    const { sheet } = await openAdd()

    fireEvent.click(within(sheet).getByRole('switch', { name: 'Botox' }))
    fireEvent.change(within(sheet).getByLabelText('Quantidade usada por atendimento: Botox'), { target: { value: '3' } })
    fireEvent.click(within(sheet).getByRole('switch', { name: 'Botox' }))
    expect(within(sheet).queryByLabelText('Quantidade usada por atendimento: Botox')).toBeNull()

    fireEvent.click(within(sheet).getByRole('switch', { name: 'Botox' }))

    expect(within(sheet).getByLabelText('Quantidade usada por atendimento: Botox').value).toBe('3')
  })

  it('na edição vem ligado o que o produto já usa, e só o que mudou vai (os usos como conjunto inteiro)', async () => {
    const api = renderPage(undefined, { routes: { 'PATCH /api/admin/stock/items/i1': () => json({ data: { item: acid() } }) } })
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Editar: Ácido hialurônico' }))
    const sheet = await screen.findByRole('dialog', { name: 'Editar produto' })
    await within(sheet).findByRole('switch', { name: 'Botox' })

    expect(within(sheet).getByRole('switch', { name: 'Preenchimento labial' }).checked).toBe(true)
    expect(within(sheet).getByLabelText('Quantidade usada por atendimento: Preenchimento labial').value).toBe('1')

    fireEvent.click(within(sheet).getByRole('switch', { name: 'Botox' }))
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar produto' }))

    await waitFor(() => expect(api.callsTo('PATCH /api/admin/stock/items/i1')).toHaveLength(1))
    expect(bodyOf(api, 'PATCH /api/admin/stock/items/i1')).toEqual({
      usage: [
        { serviceId: 'sv1', perAppointment: 1 },
        { serviceId: 'sv2', perAppointment: 1 },
      ],
    })
  })

  it('editar só o nome de um produto com uso de procedimento inativo não manda os usos', async () => {
    const withInactive = acid({
      usage: [
        { serviceId: 'sv1', serviceName: 'Preenchimento labial', perAppointment: 1 },
        { serviceId: 'sv9', serviceName: 'Procedimento antigo', perAppointment: 2 },
      ],
    })
    const api = renderPage([withInactive], { routes: { 'PATCH /api/admin/stock/items/i1': () => json({ data: { item: withInactive } }) } })
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Editar: Ácido hialurônico' }))
    const sheet = await screen.findByRole('dialog', { name: 'Editar produto' })
    await within(sheet).findByRole('switch', { name: 'Botox' })

    expect(within(sheet).queryByText('Procedimento antigo')).toBeNull()
    fireEvent.change(within(sheet).getByLabelText('Nome do produto'), { target: { value: 'Ácido 2' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar produto' }))

    await waitFor(() => expect(api.callsTo('PATCH /api/admin/stock/items/i1')).toHaveLength(1))
    expect(bodyOf(api, 'PATCH /api/admin/stock/items/i1')).toEqual({ name: 'Ácido 2' })
  })

  it('se os procedimentos não carregam, a folha avisa com "Tentar novamente" e o produto ainda pode ser salvo', async () => {
    let fails = true
    const api = renderPage(undefined, {
      routes: {
        [SERVICES]: () => (fails ? apiError(500, 'INTERNAL_ERROR') : services()),
        'PATCH /api/admin/stock/items/i1': () => json({ data: { item: acid({ name: 'Ácido 2' }) } }),
      },
    })
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Editar: Ácido hialurônico' }))
    const sheet = await screen.findByRole('dialog', { name: 'Editar produto' })

    expect(await within(sheet).findByText('Não foi possível carregar os procedimentos.')).toBeTruthy()
    fireEvent.change(within(sheet).getByLabelText('Nome do produto'), { target: { value: 'Ácido 2' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar produto' }))

    await waitFor(() => expect(api.callsTo('PATCH /api/admin/stock/items/i1')).toHaveLength(1))
    // Sem a lista de procedimentos, os usos não são tocados.
    expect(bodyOf(api, 'PATCH /api/admin/stock/items/i1')).toEqual({ name: 'Ácido 2' })
    fails = false
  })
})

describe('máscaras do valor no estoque', () => {
  it('digitar 120 vale R$ 120,00 e 1200 vira "1.200"', async () => {
    const api = renderPage(undefined, { routes: { 'POST /api/admin/stock/items': () => json({ data: { item: stockItem({ id: 'i9', name: 'Gaze' }) } }, { status: 201 }) } })
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar produto' }))
    const sheet = await screen.findByRole('dialog', { name: 'Adicionar produto' })

    fireEvent.change(within(sheet).getByLabelText('Nome do produto'), { target: { value: 'Gaze' } })
    fireEvent.change(within(sheet).getByLabelText('Quantidade que tem agora'), { target: { value: '9' } })
    fireEvent.change(within(sheet).getByLabelText('Valor de cada unidade'), { target: { value: '1200' } })
    expect(within(sheet).getByLabelText('Valor de cada unidade').value).toBe('1.200')

    fireEvent.change(within(sheet).getByLabelText('Valor de cada unidade'), { target: { value: '120' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Adicionar produto' }))

    await waitFor(() => expect(api.callsTo('POST /api/admin/stock/items')).toHaveLength(1))
    expect(bodyOf(api, 'POST /api/admin/stock/items')).toMatchObject({ unitPriceCents: 12000, quantity: 9 })
  })
})
