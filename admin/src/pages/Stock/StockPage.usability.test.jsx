// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOW, renderRoute, stubDialog, unstubDialog } from '../../test/agenda.jsx'
import { apiError, json, OWNER, stubApi } from '../../test/api.js'
import { outOfStock, stockItem } from '../../test/stock.js'
import { StockPage } from './StockPage.jsx'

// Revisão de usabilidade do Estoque (docs/design-painel-administrativo.md, 7.9.1): adicionar, remover,
// restaurar, produtos removidos, busca e estados vazios.
const LIST = 'GET /api/admin/stock/items'
const CREATE = 'POST /api/admin/stock/items'
const REMOVE = 'DELETE /api/admin/stock/items/i3'
const REMOVE_USED = 'DELETE /api/admin/stock/items/i2'
const RESTORE = 'PATCH /api/admin/stock/items/i4'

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

const product = (overrides = {}) => outOfStock({ id: 'i1', name: 'Toxina botulínica', unit: 'ampola', ...overrides })
const used = (overrides = {}) => stockItem({ id: 'i2', name: 'Luvas', unit: 'caixa', quantity: 12, ...overrides })
const fresh = (overrides = {}) =>
  stockItem({ id: 'i3', name: 'Seringas', unit: 'seringa', quantity: 5, hasMovements: false, ...overrides })
const removed = (overrides = {}) => used({ id: 'i4', name: 'Gaze', active: false, ...overrides })

const list = (...items) => () => json({ data: { items } })

function renderPage(routes = {}) {
  const api = stubApi({ [LIST]: list(product(), used(), fresh()), ...routes })
  renderRoute(<StockPage />, { staff: OWNER, path: '/estoque' })

  return api
}

const rowOf = (name) => screen.getByRole('heading', { level: 3, name }).closest('li')
const ready = () => screen.findByRole('heading', { level: 3, name: 'Luvas' })
const bodyOf = (dialog) => JSON.stringify(dialog.textContent)

describe('tela com produtos', () => {
  it('explica o uso sob o título e oferece "Adicionar produto" à vista', async () => {
    renderPage()
    await ready()

    expect(screen.getByRole('heading', { level: 1, name: 'Estoque' })).toBeTruthy()
    expect(screen.getByText('Aqui você vê quanto resta de cada produto. A quantidade diminui sozinha quando uma consulta é concluída; use “Repor” quando chegar mais.')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Adicionar produto' })).toHaveLength(1)
  })

  it('o botão "Adicionar produto" já aparece enquanto a lista carrega', () => {
    renderPage({ [LIST]: () => new Promise(() => {}) })

    expect(screen.getByRole('button', { name: 'Adicionar produto' })).toBeTruthy()
    expect(screen.getByText('Carregando o estoque')).toBeTruthy()
  })

  it('o botão continua quando a lista não carrega', async () => {
    renderPage({ [LIST]: () => apiError(500, 'INTERNAL_ERROR') })

    expect(await screen.findByText('Não foi possível carregar o estoque.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Adicionar produto' })).toBeTruthy()
  })

  it('sempre pede os removidos junto, numa chamada só', async () => {
    const api = renderPage()
    await ready()

    expect(api.callsTo(LIST)).toHaveLength(1)
    expect(api.callsTo(LIST)[0][0]).toBe('/api/admin/stock/items?includeInactive=true')
    expect(screen.queryByRole('checkbox')).toBeNull()
  })

  it('"Em falta" vem primeiro; depois, por nome', async () => {
    renderPage()
    await ready()

    const names = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)

    expect(names).toEqual(['Toxina botulínica', 'Luvas', 'Seringas'])
  })

  it('a estrutura é h1, h2 "Produtos em uso" e h3 com os nomes', async () => {
    renderPage()
    await ready()

    expect(screen.getByRole('heading', { level: 2, name: 'Produtos em uso' })).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 2, name: /Produtos removidos/ })).toBeNull()
  })

  it('cada cartão tem Repor, Corrigir, Histórico, Editar e Remover, com o nome do produto no rótulo falado', async () => {
    renderPage()
    await ready()

    const luvas = within(rowOf('Luvas'))

    expect(luvas.getByRole('button', { name: 'Repor: Luvas' }).textContent).toBe('Repor')
    expect(luvas.getByRole('button', { name: 'Corrigir quantidade: Luvas' }).textContent).toBe('Corrigir')
    expect(luvas.getByRole('button', { name: 'Histórico: Luvas' }).textContent).toBe('Histórico')
    expect(luvas.getByRole('button', { name: 'Editar: Luvas' }).textContent).toBe('Editar')
    expect(luvas.getByRole('button', { name: 'Remover: Luvas' }).textContent).toBe('Remover')
    // O número e a unidade são lidos juntos, num só texto.
    expect(rowOf('Luvas').querySelector('.stock-row__quantity').textContent).toBe('12 caixas')
    expect(rowOf('Seringas').querySelector('.stock-row__quantity').textContent).toBe('5 seringas')
    expect(luvas.queryByRole('button', { name: /Acabou|Reposto|Desfazer/ })).toBeNull()
  })

  it('a ordem do teclado: Repor, Corrigir, Histórico, Editar e Remover por último', async () => {
    renderPage()
    await ready()

    const labels = within(rowOf('Luvas'))
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'))

    expect(labels).toEqual(['Repor: Luvas', 'Corrigir quantidade: Luvas', 'Histórico: Luvas', 'Editar: Luvas', 'Remover: Luvas'])
  })

  it('sem conexão, o que grava fica desabilitado (o histórico é leitura e continua)', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderPage()
    await ready()

    expect(screen.getByRole('button', { name: 'Remover: Luvas' }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Editar: Luvas' }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Repor: Luvas' }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Corrigir quantidade: Luvas' }).disabled).toBe(true)
    vi.restoreAllMocks()
  })
})

describe('estados vazios', () => {
  it('a lista que chega vazia leva o foco do botão que sumiu ao título, não ao <body>', async () => {
    let calls = 0
    renderPage({
      [LIST]: () => json({ data: { items: ++calls === 1 ? [used({ id: 'i1' })] : [] } }),
      'POST /api/admin/stock/items/i1/restocks': () => apiError(409, 'STOCK_ITEM_INACTIVE'),
    })
    const add = await screen.findByRole('button', { name: 'Adicionar produto' })
    await ready()
    add.focus()

    fireEvent.click(screen.getByRole('button', { name: 'Repor: Luvas' }))
    const sheet = await screen.findByRole('dialog', { name: 'Repor: Luvas' })
    fireEvent.change(within(sheet).getByLabelText('Quantidade que chegou'), { target: { value: '5' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Registrar reposição' }))

    await screen.findByRole('heading', { level: 2, name: 'Nenhum produto no estoque ainda' })
    expect(add.isConnected).toBe(false)
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Estoque' })))
  })

  it('sem produto nenhum: ensina em duas frases e tem um só botão, dentro do painel', async () => {
    renderPage({ [LIST]: list() })

    expect(await screen.findByRole('heading', { level: 2, name: 'Nenhum produto no estoque ainda' })).toBeTruthy()
    expect(
      screen.getByText('Aqui você acompanha quanto resta de cada produto. Adicione o primeiro e diga quantos há; depois ligue-o aos procedimentos que o usam e a quantidade diminui sozinha.'),
    ).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Adicionar produto' })).toHaveLength(1)
    expect(screen.queryByText(/Aqui você vê quanto resta/)).toBeNull()
    expect(document.querySelector('.card-grid')).toBeNull()
  })

  it('só com removidos: não diz "nenhum cadastrado"; mostra um botão e a seção dos removidos', async () => {
    renderPage({ [LIST]: list(removed()) })

    expect(await screen.findByText('Nenhum produto na lista.')).toBeTruthy()
    expect(screen.queryByText('Nenhum produto no estoque ainda')).toBeNull()
    expect(screen.getAllByRole('button', { name: 'Adicionar produto' })).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Produtos removidos (1)' })).toBeTruthy()
  })
})

describe('remover', () => {
  it('produto que nunca teve registro: o diálogo avisa que será apagado; confirmar apaga e o foco vai ao título', async () => {
    const api = renderPage({ [REMOVE]: () => json({ data: { outcome: 'DELETED', id: 'i3' } }) })
    await ready()
    const trigger = screen.getByRole('button', { name: 'Remover: Seringas' })
    trigger.focus()

    fireEvent.click(trigger)
    const dialog = await screen.findByRole('dialog', { name: 'Remover “Seringas”?' })

    expect(dialog.textContent).toContain('Ainda há 5 seringas. “Seringas” será apagado da lista. Como nunca teve movimento, não fica nada guardado. As consultas concluídas daqui para a frente não descontam mais dele.')
    expect(api.callsTo(REMOVE)).toHaveLength(0)

    fireEvent.click(within(dialog).getByRole('button', { name: 'Remover produto' }))

    expect(await screen.findByText('Produto removido: Seringas.')).toBeTruthy()
    expect(api.callsTo(REMOVE)).toHaveLength(1)
    expect(screen.queryByRole('heading', { level: 3, name: 'Seringas' })).toBeNull()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByRole('button', { name: 'Produtos removidos (1)' })).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Estoque' })))
  })

  it('produto com registro: o diálogo diz que dá para restaurar; confirmar o guarda em "Produtos removidos"', async () => {
    renderPage({ [REMOVE_USED]: () => json({ data: { outcome: 'ARCHIVED', item: used({ active: false }) } }) })
    await ready()

    fireEvent.click(screen.getByRole('button', { name: 'Remover: Luvas' }))
    const dialog = await screen.findByRole('dialog', { name: 'Remover “Luvas”?' })

    expect(dialog.textContent).toContain('O histórico dele continua guardado. Dá para restaurar depois, em “Produtos removidos”.')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Remover produto' }))

    expect(
      await screen.findByText('Produto removido: Luvas. Para voltar com ele, abra “Produtos removidos”, no fim da página.'),
    ).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 3, name: 'Luvas' })).toBeNull()
    expect(screen.getByRole('button', { name: 'Produtos removidos (1)' })).toBeTruthy()
  })

  it('o aviso diz o que de fato aconteceu, mesmo que o diálogo tenha prometido outra coisa', async () => {
    renderPage({ [REMOVE]: () => json({ data: { outcome: 'ARCHIVED', item: fresh({ active: false, hasMovements: true }) } }) })
    await ready()

    fireEvent.click(screen.getByRole('button', { name: 'Remover: Seringas' }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remover produto' }))

    expect(await screen.findByText(/Para voltar com ele, abra “Produtos removidos”/)).toBeTruthy()
  })

  it('"Voltar" é o botão que recebe o foco e fecha sem chamar a API', async () => {
    const api = renderPage()
    await ready()

    fireEvent.click(screen.getByRole('button', { name: 'Remover: Seringas' }))
    const dialog = await screen.findByRole('dialog')

    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Voltar' }))

    fireEvent.click(within(dialog).getByRole('button', { name: 'Voltar' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(api.callsTo(REMOVE)).toHaveLength(0)
    expect(screen.getByRole('heading', { level: 3, name: 'Seringas' })).toBeTruthy()
  })

  it('404: o produto some da lista e o aviso diz que ele não existe mais', async () => {
    const api = renderPage({ [REMOVE]: () => apiError(404, 'NOT_FOUND') })
    await ready()

    fireEvent.click(screen.getByRole('button', { name: 'Remover: Seringas' }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remover produto' }))

    expect(await screen.findByText('Este produto não existe mais. A lista foi atualizada.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    await waitFor(() => expect(api.callsTo(LIST)).toHaveLength(2))
  })

  it('403: o erro fica dentro do diálogo, que continua aberto', async () => {
    renderPage({ [REMOVE]: () => apiError(403, 'FORBIDDEN') })
    await ready()

    fireEvent.click(screen.getByRole('button', { name: 'Remover: Seringas' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remover produto' }))

    expect(await within(dialog).findByText('Você não tem acesso a esta ação.')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: 'Seringas' })).toBeTruthy()
  })

  it('falha de rede: o erro fica dentro do diálogo e o produto continua na lista', async () => {
    renderPage({ [REMOVE]: () => apiError(500, 'INTERNAL_ERROR') })
    await ready()

    fireEvent.click(screen.getByRole('button', { name: 'Remover: Seringas' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remover produto' }))

    expect(await within(dialog).findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: 'Seringas' })).toBeTruthy()
  })

  it('a resposta fora do contrato vira erro dentro do diálogo, sem mexer na lista', async () => {
    renderPage({ [REMOVE]: () => json({ data: { outcome: 'MOVED' } }) })
    await ready()

    fireEvent.click(screen.getByRole('button', { name: 'Remover: Seringas' }))
    const dialog = await screen.findByRole('dialog')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Remover produto' }))

    expect(await within(dialog).findByRole('alert')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 3, name: 'Seringas' })).toBeTruthy()
  })
})

describe('produtos removidos', () => {
  const withRemoved = { [LIST]: list(used(), removed()) }

  it('a seção começa fechada, com a contagem, e abre pelo botão', async () => {
    renderPage(withRemoved)
    await ready()

    const toggle = screen.getByRole('button', { name: 'Produtos removidos (1)' })

    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('heading', { level: 3, name: 'Gaze' })).toBeNull()

    fireEvent.click(toggle)

    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    expect(toggle.getAttribute('aria-controls')).toBe(screen.getByRole('heading', { level: 3, name: 'Gaze' }).closest('[id]').id)
    expect(screen.getByText(/Estes produtos não aparecem na lista, não recebem reposições nem descontam das consultas/)).toBeTruthy()
  })

  it('o título da seção é um h2 que contém o botão', async () => {
    renderPage(withRemoved)
    await ready()

    expect(screen.getByRole('heading', { level: 2, name: 'Produtos removidos (1)' })).toBeTruthy()
  })

  it('o removido mostra o chip "Removido" e só "Restaurar"', async () => {
    renderPage(withRemoved)
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Produtos removidos (1)' }))

    const gaze = within(rowOf('Gaze'))

    expect(gaze.getByText('Removido')).toBeTruthy()
    expect(gaze.getByRole('button', { name: 'Restaurar: Gaze' }).textContent).toBe('Restaurar')
    expect(gaze.getAllByRole('button')).toHaveLength(1)
  })

  it('"Restaurar" volta o produto à lista, com o aviso, sem diálogo', async () => {
    const api = renderPage({
      ...withRemoved,
      [RESTORE]: () => json({ data: { item: removed({ active: true }) } }),
    })
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Produtos removidos (1)' }))

    fireEvent.click(screen.getByRole('button', { name: 'Restaurar: Gaze' }))

    expect(await screen.findByText('Produto restaurado: Gaze.')).toBeTruthy()
    expect(JSON.parse(api.callsTo(RESTORE)[0][1].body)).toEqual({ active: true })
    expect(within(rowOf('Gaze')).getByRole('button', { name: 'Repor: Gaze' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: /Produtos removidos/ })).toBeNull()
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Estoque' })))
  })

  it('"Restaurar" com 404: avisa e recarrega', async () => {
    const api = renderPage({ ...withRemoved, [RESTORE]: () => apiError(404, 'NOT_FOUND') })
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Produtos removidos (1)' }))

    fireEvent.click(screen.getByRole('button', { name: 'Restaurar: Gaze' }))

    expect(await screen.findByText('Este produto não existe mais. A lista foi atualizada.')).toBeTruthy()
    await waitFor(() => expect(api.callsTo(LIST)).toHaveLength(2))
  })

  it('"Restaurar" com 403: erro no alto da tela', async () => {
    renderPage({ ...withRemoved, [RESTORE]: () => apiError(403, 'FORBIDDEN') })
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Produtos removidos (1)' }))

    fireEvent.click(screen.getByRole('button', { name: 'Restaurar: Gaze' }))

    expect((await screen.findByRole('alert')).textContent).toContain('Você não tem acesso a esta ação.')
  })

  it('restaurou o último: a seção some e, quando outro produto for removido, reaparece fechada', async () => {
    renderPage({
      [LIST]: list(used(), removed()),
      [RESTORE]: () => json({ data: { item: removed({ active: true }) } }),
      [REMOVE_USED]: () => json({ data: { outcome: 'ARCHIVED', item: used({ active: false }) } }),
    })
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Produtos removidos (1)' }))
    fireEvent.click(screen.getByRole('button', { name: 'Restaurar: Gaze' }))
    await screen.findByText('Produto restaurado: Gaze.')

    expect(screen.queryByRole('button', { name: /Produtos removidos/ })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Remover: Luvas' }))
    fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Remover produto' }))

    const toggle = await screen.findByRole('button', { name: 'Produtos removidos (1)' })

    expect(toggle.getAttribute('aria-expanded')).toBe('false')
  })

  it('"Repor" num produto que acabou de ser removido por outra pessoa: avisa e recarrega', async () => {
    const api = renderPage({
      [LIST]: list(used({ id: 'i1' })),
      'POST /api/admin/stock/items/i1/restocks': () => apiError(409, 'STOCK_ITEM_INACTIVE'),
    })

    fireEvent.click(await screen.findByRole('button', { name: 'Repor: Luvas' }))
    const sheet = await screen.findByRole('dialog', { name: 'Repor: Luvas' })
    fireEvent.change(within(sheet).getByLabelText('Quantidade que chegou'), { target: { value: '5' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Registrar reposição' }))

    expect(await screen.findByText('Este produto foi removido. Restaure-o para registrar de novo.')).toBeTruthy()
    await waitFor(() => expect(api.callsTo(LIST)).toHaveLength(2))
  })
})

describe('adicionar e editar', () => {
  // Os procedimentos que a folha lista em "Usado nos procedimentos" (só os ativos).
  const SERVICES = 'GET /api/admin/services'
  const services = () => json({ data: { services: [{ id: 'sv1', name: 'Preenchimento labial', category: 'FACIAL_HARMONIZATION', durationMinutes: 60, active: true }] } })

  it('a folha de adicionar tem nome, unidade, quantidade, valor (proprietária) e os procedimentos', async () => {
    const api = renderPage({
      [SERVICES]: services,
      [CREATE]: () => json({ data: { item: fresh({ id: 'i9', name: 'Anestésico', quantity: 50, unit: 'frasco' }) } }, { status: 201 }),
    })
    await ready()

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar produto' }))
    const sheet = await screen.findByRole('dialog', { name: 'Adicionar produto' })

    expect(within(sheet).getByText('Escreva como a equipe chama o material. Sem dados de pacientes.')).toBeTruthy()
    expect(within(sheet).getByLabelText('Unidade').value).toBe('unidade')
    expect(within(sheet).getByLabelText('Valor de cada unidade')).toBeTruthy()
    expect(await within(sheet).findByRole('switch', { name: 'Preenchimento labial' })).toBeTruthy()

    fireEvent.change(within(sheet).getByLabelText('Nome do produto'), { target: { value: ' Anestésico ' } })
    fireEvent.change(within(sheet).getByLabelText('Unidade'), { target: { value: 'frasco' } })
    fireEvent.change(within(sheet).getByLabelText('Quantidade que tem agora'), { target: { value: '50' } })
    fireEvent.change(within(sheet).getByLabelText('Valor de cada unidade'), { target: { value: '120' } })
    fireEvent.click(within(sheet).getByRole('switch', { name: 'Preenchimento labial' }))
    fireEvent.click(within(sheet).getByRole('button', { name: 'Adicionar produto' }))

    expect(await screen.findByText('Produto adicionado: Anestésico, 50 frascos.')).toBeTruthy()
    expect(JSON.parse(api.callsTo(CREATE)[0][1].body)).toEqual({
      name: 'Anestésico',
      unit: 'frasco',
      quantity: 50,
      unitPriceCents: 12000,
      usage: [{ serviceId: 'sv1', perAppointment: 1 }],
    })
    expect(screen.getByRole('heading', { level: 3, name: 'Anestésico' })).toBeTruthy()
  })

  it('"Editar" abre a folha com os valores atuais; a quantidade é só texto e só o que mudou vai', async () => {
    const api = renderPage({
      [SERVICES]: services,
      'PATCH /api/admin/stock/items/i2': () => json({ data: { item: used({ name: 'Luvas M' }) } }),
    })
    await ready()

    fireEvent.click(screen.getByRole('button', { name: 'Editar: Luvas' }))
    const sheet = await screen.findByRole('dialog', { name: 'Editar produto' })

    expect(within(sheet).getByLabelText('Nome do produto').value).toBe('Luvas')
    expect(within(sheet).getByLabelText('Unidade').value).toBe('caixa')
    expect(within(sheet).getByLabelText('Valor de cada unidade').value).toBe('120,00')
    expect(within(sheet).getByText('Quantidade agora: 12 caixas. Para mudar, use Repor ou Corrigir.')).toBeTruthy()
    expect(within(sheet).queryByLabelText('Quantidade que tem agora')).toBeNull()

    fireEvent.change(within(sheet).getByLabelText('Nome do produto'), { target: { value: 'Luvas M' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar produto' }))

    expect(await screen.findByText('Produto atualizado: Luvas M.')).toBeTruthy()
    expect(JSON.parse(api.callsTo('PATCH /api/admin/stock/items/i2')[0][1].body)).toEqual({ name: 'Luvas M' })
  })

  it('nome repetido de produto em uso: erro no campo, folha aberta, sem oferecer restaurar', async () => {
    renderPage({ [CREATE]: () => apiError(409, 'STOCK_ITEM_EXISTS') })
    await ready()

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar produto' }))
    const sheet = await screen.findByRole('dialog', { name: 'Adicionar produto' })
    fireEvent.change(within(sheet).getByLabelText('Nome do produto'), { target: { value: 'Luvas' } })
    fireEvent.change(within(sheet).getByLabelText('Quantidade que tem agora'), { target: { value: '3' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Adicionar produto' }))

    expect(await within(sheet).findByText('Já existe um produto com este nome.')).toBeTruthy()
    expect(within(sheet).queryByRole('button', { name: /Restaurar/ })).toBeNull()
  })

  describe('nome repetido de produto removido', () => {
    async function openAndTypeRemovedName(routes = {}) {
      const api = renderPage({ [LIST]: list(used(), removed()), [CREATE]: () => apiError(409, 'STOCK_ITEM_EXISTS'), ...routes })
      await ready()
      fireEvent.click(screen.getByRole('button', { name: 'Adicionar produto' }))
      const sheet = await screen.findByRole('dialog', { name: 'Adicionar produto' })
      fireEvent.change(within(sheet).getByLabelText('Nome do produto'), { target: { value: 'gaze' } })
      fireEvent.change(within(sheet).getByLabelText('Quantidade que tem agora'), { target: { value: '3' } })
      fireEvent.click(within(sheet).getByRole('button', { name: 'Adicionar produto' }))
      await within(sheet).findByText('“Gaze” foi removido antes. Restaure-o em vez de criar outro.')

      return { api, sheet }
    }

    it('a folha avisa e oferece "Restaurar “Gaze”", mesmo com outra caixa e sem acento', async () => {
      const { sheet } = await openAndTypeRemovedName()

      expect(within(sheet).getByRole('button', { name: 'Restaurar “Gaze”' })).toBeTruthy()
    })

    it('restaurar pela folha fecha a folha e devolve o produto à lista', async () => {
      const { api, sheet } = await openAndTypeRemovedName({ [RESTORE]: () => json({ data: { item: removed({ active: true }) } }) })

      fireEvent.click(within(sheet).getByRole('button', { name: 'Restaurar “Gaze”' }))

      expect(await screen.findByText('Produto restaurado: Gaze.')).toBeTruthy()
      expect(JSON.parse(api.callsTo(RESTORE)[0][1].body)).toEqual({ active: true })
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(screen.getByRole('heading', { level: 3, name: 'Gaze' })).toBeTruthy()
    })

    it('se restaurar falha, o erro aparece na folha', async () => {
      const { sheet } = await openAndTypeRemovedName({ [RESTORE]: () => apiError(403, 'FORBIDDEN') })

      fireEvent.click(within(sheet).getByRole('button', { name: 'Restaurar “Gaze”' }))

      expect(await within(sheet).findByText('Você não tem acesso a esta ação.')).toBeTruthy()
    })
  })

  it('nome vazio: o erro aparece no campo e nada é enviado', async () => {
    const api = renderPage()
    await ready()

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar produto' }))
    const sheet = await screen.findByRole('dialog', { name: 'Adicionar produto' })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Adicionar produto' }))

    expect(await within(sheet).findByText('Digite o nome do produto.')).toBeTruthy()
    expect(within(sheet).getByText('Digite a quantidade.')).toBeTruthy()
    expect(api.callsTo(CREATE)).toHaveLength(0)
  })
})

describe('busca', () => {
  const many = Array.from({ length: 8 }, (_, index) =>
    fresh({ id: `p${index}`, name: ['Anestésico', 'Bicarbonato', 'Clorexidina', 'Gaze', 'Luvas de procedimento', 'Máscaras', 'Resina', 'Seringas'][index] }),
  )

  it('com menos de 8 produtos em uso, não há busca', async () => {
    renderPage({ [LIST]: list(...many.slice(0, 7)) })
    await screen.findByRole('heading', { level: 3, name: 'Gaze' })

    expect(screen.queryByRole('searchbox')).toBeNull()
  })

  it('com 8 ou mais, aparece "Buscar produto" e filtra sem acento nem maiúscula', async () => {
    renderPage({ [LIST]: list(...many) })
    await screen.findByRole('heading', { level: 3, name: 'Gaze' })

    fireEvent.change(screen.getByRole('searchbox', { name: 'Buscar produto' }), { target: { value: 'ANESTESI' } })

    expect(screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent)).toEqual(['Anestésico'])
    expect(screen.getByRole('status').textContent).toContain('1 produto encontrado.')
  })

  it('o resultado é anunciado e diz quantos produtos foram achados', async () => {
    renderPage({ [LIST]: list(...many) })
    await screen.findByRole('heading', { level: 3, name: 'Gaze' })

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'a' } })

    expect(screen.getByRole('status').textContent).toMatch(/\d+ produtos encontrados\./)
  })

  it('sem resultado: diz qual trecho não achou e "Limpar busca" devolve a lista', async () => {
    renderPage({ [LIST]: list(...many) })
    await screen.findByRole('heading', { level: 3, name: 'Gaze' })

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'luva x' } })

    expect(screen.getByText('Nenhum produto com “luva x”.')).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 3 })).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Limpar busca' }))

    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(8)
    expect(screen.getByRole('searchbox').value).toBe('')
  })

  it('Esc limpa o campo', async () => {
    renderPage({ [LIST]: list(...many) })
    await screen.findByRole('heading', { level: 3, name: 'Gaze' })
    const search = screen.getByRole('searchbox')

    fireEvent.change(search, { target: { value: 'gaze' } })
    fireEvent.keyDown(search, { key: 'Escape' })

    expect(search.value).toBe('')
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(8)
  })

  it('o resultado da busca é uma região viva que já existe, vazia, antes de digitar', async () => {
    renderPage({ [LIST]: list(...many) })
    await screen.findByRole('heading', { level: 3, name: 'Gaze' })

    const found = screen.getByRole('status')

    expect(found.textContent).toBe('')

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'gaze' } })

    expect(screen.getByRole('status')).toBe(found)
    expect(found.textContent).toBe('1 produto encontrado.')
  })

  it('a busca ativa não esconde "Produtos removidos"', async () => {
    renderPage({ [LIST]: list(...many, removed()) })
    await screen.findByRole('heading', { level: 3, name: 'Gaze' })

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'zzz' } })

    expect(screen.getByRole('button', { name: 'Produtos removidos (1)' })).toBeTruthy()
  })
})

describe('texto da tela', () => {
  it('não usa a palavra "item" em nenhum texto visível', async () => {
    renderPage({ [LIST]: list(product(), used(), fresh(), removed()) })
    await ready()
    fireEvent.click(screen.getByRole('button', { name: 'Produtos removidos (1)' }))
    fireEvent.click(screen.getByRole('button', { name: 'Remover: Luvas' }))
    await screen.findByRole('dialog')

    expect(bodyOf(document.body)).not.toMatch(/\bitens?\b/i)
  })
})
