// @vitest-environment jsdom
import { cleanup, configure, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiError, json, OWNER, stubApi } from '../../test/api.js'
import { NOW, renderRoute, stubDialog, stubViewport, unstubDialog } from '../../test/agenda.jsx'
import { FinancePage } from './FinancePage.jsx'

// Os formulários são baixados ao abrir: com a suíte inteira em paralelo, o primeiro download passa de 1 s.
configure({ asyncUtilTimeout: 5000 })

const ENTRIES = 'GET /api/admin/finance/entries'
const MISSING = 'GET /api/admin/finance/appointments/missing-income'
const CATEGORIES = 'GET /api/admin/finance/categories'
const FIXED = 'GET /api/admin/finance/fixed-expenses'
const CREATE = 'POST /api/admin/finance/fixed-expenses'
const UPDATE = 'PATCH /api/admin/finance/fixed-expenses/f1'
const END = 'POST /api/admin/finance/fixed-expenses/f1/end'
const REMOVE = 'DELETE /api/admin/finance/fixed-expenses/f1'
const SLOW = { timeout: 15000 }

// Cada formulário é baixado ao abrir (zod e React Hook Form): o primeiro download é lento com a suíte em paralelo.
vi.setConfig({ testTimeout: 20000 })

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

const fixed = (overrides = {}) => ({
  id: 'f1',
  category: 'Aluguel',
  description: 'Sala da clínica',
  amountCents: 250000,
  dayOfMonth: 5,
  startMonth: '2026-03',
  endMonth: null,
  marketing: false,
  ended: false,
  generatedMonths: 9,
  ...overrides,
})

const generated = (overrides = {}) => ({
  id: 'e5',
  kind: 'EXPENSE',
  amountCents: 250000,
  occurredOn: '2026-11-05',
  category: 'Aluguel',
  description: null,
  marketing: false,
  fixedExpense: { id: 'f1', dayOfMonth: 5 },
  appointment: null,
  ...overrides,
})

const variable = { id: 'e1', kind: 'EXPENSE', amountCents: 8000, occurredOn: '2026-11-20', category: 'Material', description: 'Luvas', marketing: false, fixedExpense: null, appointment: null }

function renderFinance({ fixedExpenses = [fixed()], entries = [generated(), variable], routes = {} } = {}) {
  stubViewport({ desktop: true })
  const api = stubApi({
    [ENTRIES]: () => json({ data: { entries, nextCursor: null } }),
    [MISSING]: () => json({ data: { appointments: [], nextCursor: null } }),
    [CATEGORIES]: () => json({ data: { categories: ['Material', 'Aluguel'] } }),
    [FIXED]: () => json({ data: { currentMonth: '2026-11', fixedExpenses } }),
    ...routes,
  })
  renderRoute(<FinancePage />, { staff: OWNER, path: '/financeiro', entry: '/financeiro' })

  return api
}

const bodyOf = (api, key) => JSON.parse(api.callsTo(key).at(-1)[1].body)
const section = () => screen.getByRole('region', { name: /Gastos fixos/ })

async function openNewForm() {
  // Com a lista vazia há dois botões iguais (o do cabeçalho e o do aviso de vazio): vale o primeiro.
  fireEvent.click((await within(await screen.findByRole('region', { name: /Gastos fixos/ })).findAllByRole('button', { name: 'Novo gasto fixo' }))[0])

  return screen.findByRole('dialog', { name: 'Novo gasto fixo' }, SLOW)
}

async function openEditForm() {
  fireEvent.click(await screen.findByRole('button', { name: 'Editar o gasto fixo: Aluguel' }))

  return screen.findByRole('dialog', { name: 'Editar gasto fixo' }, SLOW)
}

describe('Financeiro: seção "Gastos fixos"', () => {
  it('fica entre as consultas sem valor e os lançamentos, com a contagem e a explicação', async () => {
    renderFinance()

    const headings = (await screen.findAllByRole('heading', { level: 2 })).map((heading) => heading.textContent)

    expect(headings).toEqual(['Consultas sem valor informado (0)', 'Gastos fixos (1)', 'Lançamentos'])
    expect(screen.getByText('Entram sozinhos todo mês, no dia combinado, até você encerrar.')).toBeTruthy()
  })

  it('cada gasto fixo: categoria, descrição, valor por mês, dia e desde quando', async () => {
    renderFinance()
    const card = (await screen.findByRole('heading', { level: 3, name: 'Aluguel' })).closest('li')

    expect(within(card).getByText('Sala da clínica')).toBeTruthy()
    expect(within(card).getByText(/R\$\s2\.500,00/)).toBeTruthy()
    expect(card.textContent).toContain('por mês · todo dia 5')
    expect(within(card).getByText('Desde 03/2026 · sem data para acabar')).toBeTruthy()
    expect(within(card).getByRole('button', { name: 'Editar o gasto fixo: Aluguel' })).toBeTruthy()
    expect(within(card).getByRole('button', { name: 'Encerrar o gasto fixo: Aluguel' })).toBeTruthy()
  })

  it('com data de fim: "De 03/2026 até 12/2026"', async () => {
    renderFinance({ fixedExpenses: [fixed({ endMonth: '2026-12' })] })

    expect(await screen.findByText('De 03/2026 até 12/2026')).toBeTruthy()
  })

  it('só os em vigor aparecem: o encerrado não entra na lista nem na contagem', async () => {
    renderFinance({ fixedExpenses: [fixed(), fixed({ id: 'f2', category: 'Internet', endMonth: '2026-10', ended: true })] })

    expect(await screen.findByRole('heading', { level: 2, name: 'Gastos fixos (1)' })).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 3, name: 'Internet' })).toBeNull()
  })

  it('vazio: avisa e oferece o cadastro', async () => {
    renderFinance({ fixedExpenses: [] })

    expect(await screen.findByText('Nenhum gasto fixo cadastrado.')).toBeTruthy()
    expect(screen.getByText('Aluguel, internet e outras contas de todo mês entram sozinhos.')).toBeTruthy()
    expect(within(section()).getAllByRole('button', { name: 'Novo gasto fixo' }).length).toBeGreaterThan(0)
  })

  it('erro: aviso na seção e "Tentar novamente" que refaz só ela', async () => {
    let fails = true
    const api = renderFinance({
      routes: { [FIXED]: () => (fails ? apiError(500, 'INTERNAL_ERROR') : json({ data: { currentMonth: '2026-11', fixedExpenses: [fixed()] } })) },
    })

    expect(await screen.findByText('Não foi possível carregar os gastos fixos.')).toBeTruthy()
    fails = false
    fireEvent.click(within(section()).getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByRole('heading', { level: 3, name: 'Aluguel' })).toBeTruthy()
    expect(api.callsTo(ENTRIES)).toHaveLength(1)
  })

  it('trocar de mês não recarrega os gastos fixos', async () => {
    const api = renderFinance()
    await screen.findByRole('heading', { level: 3, name: 'Aluguel' })

    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))
    await waitFor(() => expect(api.callsTo(ENTRIES)).toHaveLength(2))

    expect(api.callsTo(FIXED)).toHaveLength(1)
  })
})

describe('Financeiro: lançamentos de gasto fixo e variável', () => {
  it('o gasto que entrou sozinho leva o chip "Gasto fixo" e só "Editar gasto fixo"; o outro é variável', async () => {
    renderFinance()
    const table = await screen.findByRole('table', { name: 'Lançamentos do mês' })
    const row = within(table).getByText('Entrou sozinho · todo dia 5').closest('tr')

    expect(within(row).getByText('Gasto fixo')).toBeTruthy()
    expect(within(row).getByRole('button', { name: 'Editar gasto fixo: Aluguel' })).toBeTruthy()
    expect(within(row).queryByRole('button', { name: /^Apagar/ })).toBeNull()
    expect(within(within(table).getByText('Luvas').closest('tr')).getByText('Gasto variável')).toBeTruthy()
  })

  it('"Editar gasto fixo" na linha abre a folha do gasto fixo de origem', async () => {
    renderFinance()
    const table = await screen.findByRole('table', { name: 'Lançamentos do mês' })

    fireEvent.click(within(table).getByRole('button', { name: 'Editar gasto fixo: Aluguel' }))

    const sheet = await screen.findByRole('dialog', { name: 'Editar gasto fixo' }, SLOW)
    expect(within(sheet).getByLabelText('Categoria').value).toBe('Aluguel')
  })

  it('no formulário de novo gasto, a dica manda cadastrar o que se repete em Gastos fixos', async () => {
    renderFinance({ fixedExpenses: [] })
    fireEvent.click((await screen.findAllByRole('button', { name: 'Novo lançamento' }))[0])
    const sheet = await screen.findByRole('dialog', { name: 'Novo lançamento' }, SLOW)

    expect(within(sheet).getByText('Gasto que se repete todo mês, como o aluguel? Cadastre em Gastos fixos.')).toBeTruthy()

    fireEvent.click(within(sheet).getByRole('radio', { name: 'Ganho' }))
    expect(within(sheet).queryByText(/Cadastre em Gastos fixos/)).toBeNull()
  })
})

describe('Financeiro: criar gasto fixo', () => {
  it('o dia e os meses se formatam sozinhos; o envio vai em centavos e meses AAAA-MM', async () => {
    const api = renderFinance({
      fixedExpenses: [],
      routes: { [CREATE]: () => json({ data: { fixedExpense: fixed() } }, { status: 201 }) },
    })
    const sheet = await openNewForm()

    expect(within(sheet).getByLabelText('Mês de início').value).toBe('11/2026')
    fireEvent.change(within(sheet).getByLabelText('Categoria'), { target: { value: 'Aluguel' } })
    fireEvent.change(within(sheet).getByLabelText('Valor por mês'), { target: { value: '2.500,00' } })
    fireEvent.change(within(sheet).getByLabelText('Dia do mês'), { target: { value: '05' } })
    fireEvent.change(within(sheet).getByLabelText('Mês de início'), { target: { value: '032026' } })
    expect(within(sheet).getByLabelText('Mês de início').value).toBe('03/2026')
    fireEvent.change(within(sheet).getByLabelText('Mês de fim (opcional)'), { target: { value: '122026' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Criar gasto fixo' }))

    await waitFor(() => expect(api.callsTo(CREATE)).toHaveLength(1))
    expect(bodyOf(api, CREATE)).toEqual({
      category: 'Aluguel',
      amountCents: 250000,
      dayOfMonth: 5,
      startMonth: '2026-03',
      endMonth: '2026-12',
      marketing: false,
    })
    expect(await screen.findByText('Gasto fixo criado. Ele entra todo mês a partir de março de 2026.')).toBeTruthy()
    await waitFor(() => expect(api.callsTo(FIXED).length).toBeGreaterThan(1))
  })

  it('dia fora de 1 a 31 e mês inválido mostram o erro no campo e não enviam', async () => {
    const api = renderFinance({ fixedExpenses: [] })
    const sheet = await openNewForm()

    fireEvent.change(within(sheet).getByLabelText('Categoria'), { target: { value: 'Aluguel' } })
    fireEvent.change(within(sheet).getByLabelText('Valor por mês'), { target: { value: '100' } })
    fireEvent.change(within(sheet).getByLabelText('Dia do mês'), { target: { value: '45' } })
    fireEvent.change(within(sheet).getByLabelText('Mês de início'), { target: { value: '132026' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Criar gasto fixo' }))

    expect(await within(sheet).findByText('Use um dia de 1 a 31.')).toBeTruthy()
    expect(within(sheet).getByText('Escreva o mês e o ano, como 03/2027.')).toBeTruthy()
    expect(api.callsTo(CREATE)).toHaveLength(0)
  })

  it('o teto de 50 gastos fixos (409) aparece com mensagem clara e a folha continua aberta', async () => {
    renderFinance({ fixedExpenses: [], routes: { [CREATE]: () => apiError(409, 'FIXED_EXPENSE_LIMIT') } })
    const sheet = await openNewForm()

    fireEvent.change(within(sheet).getByLabelText('Categoria'), { target: { value: 'Aluguel' } })
    fireEvent.change(within(sheet).getByLabelText('Valor por mês'), { target: { value: '100' } })
    fireEvent.change(within(sheet).getByLabelText('Dia do mês'), { target: { value: '5' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Criar gasto fixo' }))

    expect(await within(sheet).findByText('Você já tem 50 gastos fixos em vigor. Encerre ou apague algum para cadastrar outro.')).toBeTruthy()
    expect(screen.getByRole('dialog', { name: 'Novo gasto fixo' })).toBeTruthy()
  })

  it('sistema ocupado (503): mensagem própria, sem fechar', async () => {
    renderFinance({ fixedExpenses: [], routes: { [CREATE]: () => apiError(503, 'SERVICE_BUSY') } })
    const sheet = await openNewForm()

    fireEvent.change(within(sheet).getByLabelText('Categoria'), { target: { value: 'Aluguel' } })
    fireEvent.change(within(sheet).getByLabelText('Valor por mês'), { target: { value: '100' } })
    fireEvent.change(within(sheet).getByLabelText('Dia do mês'), { target: { value: '5' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Criar gasto fixo' }))

    expect(await within(sheet).findByText('O sistema está ocupado agora. Tente de novo em instantes.')).toBeTruthy()
  })
})

describe('Financeiro: editar gasto fixo', () => {
  it('abre com os valores atuais; o mês de início é só leitura e diz como mudar', async () => {
    renderFinance()
    const sheet = await openEditForm()

    expect(within(sheet).getByLabelText('Valor por mês').value).toBe('2.500,00')
    expect(within(sheet).getByLabelText('Dia do mês').value).toBe('5')
    const start = within(sheet).getByLabelText('Mês de início')
    expect(start.value).toBe('03/2026')
    expect(start.readOnly).toBe(true)
    expect(within(sheet).getByText('Para mudar o começo, encerre este gasto e cadastre outro.')).toBeTruthy()
  })

  it('mudar o valor mostra a nota "vale a partir de {mês}" e envia só o que mudou', async () => {
    const api = renderFinance({ routes: { [UPDATE]: () => json({ data: { fixedExpense: fixed({ amountCents: 270000 }) } }) } })
    const sheet = await openEditForm()

    expect(within(sheet).queryByText(/O novo valor vale a partir de/)).toBeNull()
    fireEvent.change(within(sheet).getByLabelText('Valor por mês'), { target: { value: '2.700,00' } })

    expect(within(sheet).getByText('O novo valor vale a partir de novembro de 2026. Os meses anteriores não mudam.')).toBeTruthy()
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() => expect(api.callsTo(UPDATE)).toHaveLength(1))
    expect(bodyOf(api, UPDATE)).toEqual({ amountCents: 270000 })
    expect(await screen.findByText('Gasto fixo atualizado.')).toBeTruthy()
  })

  it('sem mudança: "Nada foi alterado." e nada é enviado', async () => {
    const api = renderFinance()
    const sheet = await openEditForm()

    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar alterações' }))

    expect(await within(sheet).findByText('Nada foi alterado.')).toBeTruthy()
    expect(api.callsTo(UPDATE)).toHaveLength(0)
  })

  it('o gasto fixo que já não existe (404): fecha a folha e avisa que a lista foi atualizada', async () => {
    renderFinance({ routes: { [UPDATE]: () => apiError(404, 'NOT_FOUND') } })
    const sheet = await openEditForm()

    fireEvent.change(within(sheet).getByLabelText('Valor por mês'), { target: { value: '2.700,00' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar alterações' }))

    expect(await screen.findByText('Este gasto fixo já não existe. A lista foi atualizada.')).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: 'Editar gasto fixo' })).toBeNull()
  })
})

describe('Financeiro: "Cadastrou por engano? Apagar este gasto fixo"', () => {
  it('só existe ao editar; o diálogo diz quantos meses saem e lembra do "Encerrar"', async () => {
    renderFinance()
    const sheet = await openEditForm()

    fireEvent.click(within(sheet).getByRole('button', { name: 'Cadastrou por engano? Apagar este gasto fixo' }))

    const dialog = await screen.findByRole('dialog', { name: 'Apagar o gasto fixo Aluguel?' })
    expect(within(dialog).getByText(/os 9 meses que ele já lançou/)).toBeTruthy()
    expect(within(dialog).getByText(/Para só parar de lançar, use "Encerrar"/)).toBeTruthy()
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Voltar' }))
  })

  it('confirmar apaga, fecha tudo, avisa quantos lançamentos saíram e recarrega', async () => {
    const api = renderFinance({ routes: { [REMOVE]: () => json({ data: { removedEntries: 9 } }) } })
    const sheet = await openEditForm()

    fireEvent.click(within(sheet).getByRole('button', { name: 'Cadastrou por engano? Apagar este gasto fixo' }))
    fireEvent.click(within(await screen.findByRole('dialog', { name: 'Apagar o gasto fixo Aluguel?' })).getByRole('button', { name: 'Apagar gasto fixo' }))

    expect(await screen.findByText('Gasto fixo apagado, com 9 lançamentos.')).toBeTruthy()
    expect(api.callsTo(REMOVE)).toHaveLength(1)
    await waitFor(() => expect(api.callsTo(FIXED).length).toBeGreaterThan(1))
  })

  it('o cadastro novo não oferece apagar', async () => {
    renderFinance({ fixedExpenses: [] })
    const sheet = await openNewForm()

    expect(within(sheet).queryByRole('button', { name: /Apagar este gasto fixo/ })).toBeNull()
  })
})

describe('Financeiro: encerrar gasto fixo', () => {
  async function openEnd() {
    fireEvent.click(await screen.findByRole('button', { name: 'Encerrar o gasto fixo: Aluguel' }))

    return screen.findByRole('dialog', { name: 'Encerrar Aluguel?' })
  }

  it('o diálogo difícil diz o mês da última entrada; "Voltar" é o principal e tem o foco', async () => {
    renderFinance()
    const dialog = await openEnd()

    expect(
      within(dialog).getByText(
        'Ele entra pela última vez em novembro de 2026. Os meses já lançados continuam na lista. Para voltar a lançar, cadastre um novo gasto fixo.',
      ),
    ).toBeTruthy()
    expect(document.activeElement).toBe(within(dialog).getByRole('button', { name: 'Voltar' }))
  })

  it('confirmar chama a rota própria, avisa e recarrega a lista', async () => {
    const api = renderFinance({ routes: { [END]: () => json({ data: { fixedExpense: fixed({ endMonth: '2026-11' }) } }) } })
    const dialog = await openEnd()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Encerrar gasto fixo' }))

    expect(await screen.findByText('Gasto fixo encerrado.')).toBeTruthy()
    expect(api.callsTo(END)).toHaveLength(1)
    await waitFor(() => expect(api.callsTo(FIXED).length).toBeGreaterThan(1))
  })

  it('já encerrado em outro lugar (409): avisa e atualiza a lista, sem erro cru', async () => {
    renderFinance({ routes: { [END]: () => apiError(409, 'FIXED_EXPENSE_ENDED') } })
    const dialog = await openEnd()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Encerrar gasto fixo' }))

    expect(await screen.findByText('Este gasto fixo já não existe. A lista foi atualizada.')).toBeTruthy()
  })

  it('gasto fixo que ainda não começou (422): explica que o caminho é apagar o cadastro, sem fechar', async () => {
    renderFinance({ routes: { [END]: () => apiError(422, 'VALIDATION_ERROR') } })
    const dialog = await openEnd()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Encerrar gasto fixo' }))

    expect(await within(dialog).findByText(/ainda não começou.*Apagar este gasto fixo/)).toBeTruthy()
    expect(screen.getByRole('dialog', { name: 'Encerrar Aluguel?' })).toBeTruthy()
  })

  it('sem conexão, os botões do gasto fixo ficam desabilitados', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderFinance()
    await screen.findByRole('heading', { level: 3, name: 'Aluguel' })

    expect(screen.getByRole('button', { name: 'Editar o gasto fixo: Aluguel' }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Encerrar o gasto fixo: Aluguel' }).disabled).toBe(true)
  })
})
