// @vitest-environment jsdom
import { act, cleanup, configure, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { apiError, json, noContent, OWNER, stubApi } from '../../test/api.js'
import { appointment, NOW, renderRoute, stubDialog, stubViewport, unstubDialog } from '../../test/agenda.jsx'
import { FinancePage } from './FinancePage.jsx'

// Os diálogos são carregados sob demanda: com a máquina ocupada (suíte inteira em paralelo), o primeiro
// carregamento passa do 1 s padrão do findBy. O mesmo ajuste dos testes de rota.
configure({ asyncUtilTimeout: 5000 })

const ENTRIES = 'GET /api/admin/finance/entries'
const MISSING = 'GET /api/admin/finance/appointments/missing-income'
const CATEGORIES = 'GET /api/admin/finance/categories'
const FIXED = 'GET /api/admin/finance/fixed-expenses'
const CREATE = 'POST /api/admin/finance/entries'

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

const plain = (text) => text.replace(/ /g, ' ')

const manual = (overrides = {}) => ({
  id: 'e1',
  kind: 'EXPENSE',
  amountCents: 8000,
  occurredOn: '2026-11-20',
  category: 'Material',
  description: 'Luvas',
  marketing: false,
  appointment: null,
  ...overrides,
})
const linked = (overrides = {}) =>
  manual({
    id: 'e2',
    kind: 'INCOME',
    amountCents: 15000,
    occurredOn: '2026-11-22',
    category: null,
    description: null,
    appointment: { id: 'a1', startsAt: '2026-11-22T12:00:00.000Z', serviceName: 'Botox', patientName: 'Maria Silva' },
    ...overrides,
  })
const done = (overrides = {}) =>
  appointment({
    id: 'a9',
    status: 'COMPLETED',
    startsAt: '2026-11-18T12:00:00.000Z',
    endsAt: '2026-11-18T13:00:00.000Z',
    patient: { type: 'ACCOUNT', name: 'Carla Dias', phone: '+5583988081231' },
    service: { id: 's1', name: 'Facetas' },
    allowedActions: ['reportIncome'],
    ...overrides,
  })

function renderFinance({ entries = [manual(), linked()], missing = [done()], routes = {}, entry = '/financeiro', desktop = true } = {}) {
  stubViewport({ desktop })
  const api = stubApi({
    [ENTRIES]: () => json({ data: { entries, nextCursor: null } }),
    [MISSING]: () => json({ data: { appointments: missing, nextCursor: null } }),
    [CATEGORIES]: () => json({ data: { categories: ['Material', 'Aluguel'] } }),
    [FIXED]: () => json({ data: { currentMonth: '2026-11', fixedExpenses: [] } }),
    ...routes,
  })
  const router = renderRoute(<FinancePage />, { staff: OWNER, path: '/financeiro', entry })

  return { api, router }
}

const query = (api, key) => new URL(api.callsTo(key).at(-1)[0], 'http://x').searchParams

describe('Financeiro: estrutura', () => {
  it('título, "Registro interno. Não é cobrança." e as duas seções com contagem', async () => {
    renderFinance()

    expect(await screen.findByRole('heading', { level: 2, name: 'Consultas sem valor informado (1)' })).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Financeiro' })).toBeTruthy()
    expect(screen.getByText('Registro interno. Não é cobrança.')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Lançamentos' })).toBeTruthy()
    expect(screen.getByRole('navigation', { name: 'Mês' })).toBeTruthy()
    expect(screen.getByText('novembro de 2026')).toBeTruthy()
  })

  it('mostra os valores em reais, com o sinal e o formato brasileiro', async () => {
    renderFinance({ entries: [manual({ amountCents: 123456 }), linked()] })

    await screen.findByText('Luvas')
    const amounts = screen.getAllByText(/R\$/).map((node) => plain(node.textContent))
    expect(amounts).toEqual(['− R$ 1.234,56', '+ R$ 150,00'])
  })

  it('consultas sem valor: data, paciente e procedimento, com "Informar valor"', async () => {
    renderFinance()

    expect(await screen.findByText('Carla Dias')).toBeTruthy()
    expect(screen.getByText('qua., 18 de nov. · Facetas')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Informar valor da consulta de Carla Dias' })).toBeTruthy()
  })

  it('pede o mês atual por padrão', async () => {
    const { api } = renderFinance()
    await screen.findByText('Luvas')

    expect(query(api, ENTRIES).get('month')).toBe('2026-11')
    expect(query(api, MISSING).get('month')).toBe('2026-11')
  })

  it('vazio: cada seção diz o que não há', async () => {
    renderFinance({ entries: [], missing: [] })

    expect(await screen.findByText('Nenhuma consulta realizada sem valor neste mês.')).toBeTruthy()
    expect(screen.getByText('Nenhum lançamento neste mês.')).toBeTruthy()
    expect(screen.getAllByRole('button', { name: 'Novo lançamento' }).length).toBeGreaterThanOrEqual(1)
  })

  it('carregando: esqueletos nas duas seções', () => {
    renderFinance({ routes: { [ENTRIES]: () => new Promise(() => {}), [MISSING]: () => new Promise(() => {}) } })

    expect(document.querySelectorAll('.skeleton').length).toBeGreaterThanOrEqual(2)
  })

  it('erro por seção, com "Tentar novamente" que refaz só aquela', async () => {
    let fail = true
    const { api } = renderFinance({
      routes: { [ENTRIES]: () => (fail ? apiError(500, 'INTERNAL_ERROR') : json({ data: { entries: [manual()], nextCursor: null } })) },
    })

    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível carregar os lançamentos.')
    expect(await screen.findByText('Carla Dias')).toBeTruthy()
    fail = false
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByText('Luvas')).toBeTruthy()
    expect(api.callsTo(MISSING)).toHaveLength(1)
  })
})

describe('Financeiro: mês e filtro', () => {
  it('trocar o mês refaz os pedidos; o próximo mês não é oferecido no mês atual', async () => {
    const { api, router } = renderFinance()
    await screen.findByText('Luvas')
    expect(screen.getByRole('button', { name: 'Próximo mês' }).hasAttribute('disabled')).toBe(true)

    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))

    expect(await screen.findByText('outubro de 2026')).toBeTruthy()
    expect(router.state.location.search).toBe('?mes=2026-10')
    await waitFor(() => expect(query(api, ENTRIES).get('month')).toBe('2026-10'))
    await waitFor(() => expect(query(api, MISSING).get('month')).toBe('2026-10'))
    expect(screen.getByRole('button', { name: 'Próximo mês' }).hasAttribute('disabled')).toBe(false)
  })

  it('um endereço com mês futuro ou inválido abre o mês atual', async () => {
    renderFinance({ entry: '/financeiro?mes=2027-05' })
    expect(await screen.findByText('novembro de 2026')).toBeTruthy()

    cleanup()
    renderFinance({ entry: '/financeiro?mes=<script>' })
    expect(await screen.findByText('novembro de 2026')).toBeTruthy()
  })

  it('o filtro tem quatro opções e cada uma pede só aquele tipo', async () => {
    const { api } = renderFinance()
    await screen.findByText('Luvas')

    expect(screen.getAllByRole('radio').map((radio) => radio.closest('label').textContent)).toEqual([
      'Todos',
      'Ganhos',
      'Gastos fixos',
      'Gastos variáveis',
    ])

    fireEvent.click(screen.getByRole('radio', { name: 'Ganhos' }))
    await waitFor(() => expect(query(api, ENTRIES).get('kind')).toBe('INCOME'))

    fireEvent.click(screen.getByRole('radio', { name: 'Gastos fixos' }))
    await waitFor(() => expect(query(api, ENTRIES).get('expenseType')).toBe('FIXED'))
    expect(query(api, ENTRIES).get('kind')).toBeNull()

    fireEvent.click(screen.getByRole('radio', { name: 'Gastos variáveis' }))
    await waitFor(() => expect(query(api, ENTRIES).get('expenseType')).toBe('VARIABLE'))

    fireEvent.click(screen.getByRole('radio', { name: 'Todos' }))
    await waitFor(() => expect(query(api, ENTRIES).get('expenseType')).toBeNull())
    expect(query(api, ENTRIES).get('kind')).toBeNull()
  })
})

describe('Financeiro: novo lançamento', () => {
  async function openForm() {
    fireEvent.click(screen.getAllByRole('button', { name: 'Novo lançamento' })[0])
    return screen.findByRole('dialog', { name: 'Novo lançamento' })
  }

  it('abre a folha com o foco no primeiro campo; "Gasto com divulgação" só aparece no gasto', async () => {
    renderFinance()
    await screen.findByText('Luvas')
    const dialog = await openForm()

    // O foco inicial vai à opção marcada ("Gasto" é o padrão), não à primeira do grupo.
    await waitFor(() => expect(document.activeElement).toBe(within(dialog).getByRole('radio', { name: 'Gasto' })))
    expect(within(dialog).getByRole('checkbox', { name: 'Gasto com divulgação' })).toBeTruthy()
    expect(within(dialog).getByText('Entra no custo por paciente novo.')).toBeTruthy()
    expect(within(dialog).getByText('Opcional. Não escreva dados de saúde nem dados de pacientes.')).toBeTruthy()

    fireEvent.click(within(dialog).getByRole('radio', { name: 'Ganho' }))
    expect(within(dialog).queryByRole('checkbox', { name: 'Gasto com divulgação' })).toBeNull()
  })

  it('cria um gasto com divulgação: corpo do contrato, valor em centavos, aviso e lista recarregada', async () => {
    let created = false
    const { api } = renderFinance({
      routes: {
        [ENTRIES]: () => json({ data: { entries: created ? [manual({ id: 'e3', description: 'Anúncio', category: 'Divulgação', marketing: true, amountCents: 50000 })] : [], nextCursor: null } }),
        [CREATE]: () => {
          created = true
          return json({ data: { entry: manual({ id: 'e3' }) } }, { status: 201 })
        },
      },
    })
    await screen.findByText('Nenhum lançamento neste mês.')
    const dialog = await openForm()

    fireEvent.change(within(dialog).getByLabelText('Valor'), { target: { value: '500' } })
    fireEvent.change(within(dialog).getByLabelText('Data'), { target: { value: '2026-11-20' } })
    fireEvent.change(within(dialog).getByLabelText('Categoria'), { target: { value: 'Divulgação' } })
    fireEvent.change(within(dialog).getByLabelText('Descrição'), { target: { value: 'Anúncio' } })
    fireEvent.click(within(dialog).getByRole('checkbox', { name: 'Gasto com divulgação' }))
    fireEvent.click(within(dialog).getByRole('button', { name: 'Criar lançamento' }))

    expect(await screen.findByText('Lançamento criado.')).toBeTruthy()
    expect(JSON.parse(api.callsTo(CREATE)[0][1].body)).toEqual({
      kind: 'EXPENSE',
      amountCents: 50000,
      occurredOn: '2026-11-20',
      category: 'Divulgação',
      description: 'Anúncio',
      marketing: true,
    })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(await screen.findByText('Anúncio')).toBeTruthy()
    expect(screen.getByText('Divulgação', { selector: '.entries-list__tag' })).toBeTruthy()
  })

  it('as categorias já usadas viram sugestões do campo', async () => {
    renderFinance()
    await screen.findByText('Luvas')
    const dialog = await openForm()

    const input = within(dialog).getByLabelText('Categoria')
    const list = document.getElementById(input.getAttribute('list'))
    await waitFor(() => expect([...list.querySelectorAll('option')].map((option) => option.value)).toEqual(['Material', 'Aluguel']))
  })

  it('valida antes de enviar: valor vazio, zero e categoria em branco', async () => {
    const { api } = renderFinance()
    await screen.findByText('Luvas')
    const dialog = await openForm()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Criar lançamento' }))
    expect(await within(dialog).findByText('Informe o valor.')).toBeTruthy()
    expect(within(dialog).getByText('Informe a categoria.')).toBeTruthy()

    fireEvent.change(within(dialog).getByLabelText('Valor'), { target: { value: '0' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Criar lançamento' }))
    expect(await within(dialog).findByText('O valor do lançamento precisa ser maior que zero.')).toBeTruthy()
    expect(api.callsTo(CREATE)).toHaveLength(0)
  })

  it('erro do servidor fica na folha, que continua aberta; sem conexão, o botão fica desabilitado', async () => {
    renderFinance({ routes: { [CREATE]: () => apiError(403, 'FORBIDDEN') } })
    await screen.findByText('Luvas')
    const dialog = await openForm()
    fireEvent.change(within(dialog).getByLabelText('Valor'), { target: { value: '10' } })
    fireEvent.change(within(dialog).getByLabelText('Categoria'), { target: { value: 'Material' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Criar lançamento' }))

    expect((await within(dialog).findByRole('alert')).textContent).toBe('Você não tem permissão para esta ação.')

    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    cleanup()
    renderFinance()
    await screen.findByText('Luvas')
    const offline = await openForm()
    expect(within(offline).getByRole('button', { name: 'Criar lançamento' }).hasAttribute('disabled')).toBe(true)
  })
})

describe('Financeiro: editar e apagar', () => {
  it('editar manda só o que mudou', async () => {
    const { api } = renderFinance({
      routes: { 'PATCH /api/admin/finance/entries/e1': () => json({ data: { entry: manual({ amountCents: 9000 }) } }) },
    })
    await screen.findByText('Luvas')

    fireEvent.click(screen.getByRole('button', { name: 'Editar o lançamento: Luvas' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar lançamento' })
    expect(within(dialog).getByLabelText('Valor').value).toBe('80,00')
    fireEvent.change(within(dialog).getByLabelText('Valor'), { target: { value: '90' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))

    expect(await screen.findByText('Lançamento atualizado.')).toBeTruthy()
    expect(JSON.parse(api.callsTo('PATCH /api/admin/finance/entries/e1')[0][1].body)).toEqual({ amountCents: 9000 })
  })

  it('sem alterar nada, avisa e não chama a API', async () => {
    const { api } = renderFinance()
    await screen.findByText('Luvas')

    fireEvent.click(screen.getByRole('button', { name: 'Editar o lançamento: Luvas' }))
    const dialog = await screen.findByRole('dialog', { name: 'Editar lançamento' })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar alterações' }))

    expect(await within(dialog).findByText('Nada foi alterado.')).toBeTruthy()
    expect(api.callsTo('PATCH /api/admin/finance/entries/e1')).toHaveLength(0)
  })

  it('apagar pede confirmação (difícil de desfazer), apaga, avisa e recarrega', async () => {
    const { api } = renderFinance({ routes: { 'DELETE /api/admin/finance/entries/e1': () => noContent() } })
    await screen.findByText('Luvas')

    fireEvent.click(screen.getByRole('button', { name: 'Apagar o lançamento: Luvas' }))
    const dialog = screen.getByRole('dialog', { name: 'Apagar este lançamento?' })
    expect(within(dialog).getByRole('button', { name: 'Voltar' }).classList.contains('button--primary')).toBe(true)
    fireEvent.click(within(dialog).getByRole('button', { name: 'Apagar lançamento' }))

    expect(await screen.findByText('Lançamento apagado.')).toBeTruthy()
    expect(api.callsTo('DELETE /api/admin/finance/entries/e1')).toHaveLength(1)
    await waitFor(() => expect(api.callsTo(ENTRIES).length).toBeGreaterThanOrEqual(2))
  })

  it('409 ao apagar (ganho de consulta): "Este ganho vem de uma consulta. Corrija o valor da consulta."', async () => {
    renderFinance({ routes: { 'DELETE /api/admin/finance/entries/e1': () => apiError(409, 'LINKED_TO_APPOINTMENT') } })
    await screen.findByText('Luvas')

    fireEvent.click(screen.getByRole('button', { name: 'Apagar o lançamento: Luvas' }))
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Apagar lançamento' }))

    expect((await within(screen.getByRole('dialog')).findByRole('alert')).textContent).toBe(
      'Este ganho vem de uma consulta. Corrija o valor da consulta.',
    )
  })

  it('ganho de consulta: sem Editar nem Apagar', async () => {
    renderFinance({ entries: [linked()] })
    await screen.findByText('Consulta: Botox')

    expect(screen.queryByRole('button', { name: /^Editar/ })).toBeNull()
    expect(screen.queryByRole('button', { name: /^Apagar/ })).toBeNull()
  })
})

describe('Financeiro: valor da consulta', () => {
  const INCOME = 'GET /api/admin/finance/appointments/a9/income'
  const SAVE = 'PUT /api/admin/finance/appointments/a9/income'

  it('"Informar valor" abre o diálogo, grava o valor, avisa e recarrega as duas seções', async () => {
    let saved = false
    const { api } = renderFinance({
      routes: {
        [MISSING]: () => json({ data: { appointments: saved ? [] : [done()], nextCursor: null } }),
        [INCOME]: () => json({ data: { appointmentId: 'a9', entry: null, suggestedAmountCents: null } }),
        [SAVE]: () => {
          saved = true
          return json({ data: { appointment: done(), entry: manual({ id: 'e9', kind: 'INCOME', amountCents: 20000, appointment: null }) } })
        },
      },
    })
    await screen.findByText('Carla Dias')

    fireEvent.click(screen.getByRole('button', { name: 'Informar valor da consulta de Carla Dias' }))
    const dialog = await screen.findByRole('dialog', { name: 'Valor recebido' })
    fireEvent.change(await within(dialog).findByLabelText('Valor'), { target: { value: '200' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar valor' }))

    expect(await screen.findByText('Valor da consulta de Carla Dias registrado.')).toBeTruthy()
    expect(JSON.parse(api.callsTo(SAVE)[0][1].body)).toEqual({ amountCents: 20000 })
    expect(await screen.findByText('Nenhuma consulta realizada sem valor neste mês.')).toBeTruthy()
    expect(api.callsTo(ENTRIES).length).toBeGreaterThanOrEqual(2)
  })

  it('"Corrigir valor" num ganho de consulta abre o diálogo já com o valor informado', async () => {
    renderFinance({
      entries: [linked()],
      missing: [],
      routes: {
        'GET /api/admin/finance/appointments/a1/income': () => json({ data: { appointmentId: 'a1', entry: linked(), suggestedAmountCents: 18000 } }),
      },
    })
    await screen.findByText('Consulta: Botox')

    fireEvent.click(screen.getByRole('button', { name: 'Corrigir valor da consulta de Maria Silva' }))

    const dialog = await screen.findByRole('dialog', { name: 'Valor recebido' })
    expect((await within(dialog).findByLabelText('Valor')).value).toBe('150,00')
  })

  it('409 no diálogo: avisa que outra pessoa atualizou e recarrega', async () => {
    const { api } = renderFinance({
      routes: {
        [INCOME]: () => json({ data: { appointmentId: 'a9', entry: null, suggestedAmountCents: null } }),
        [SAVE]: () => apiError(409, 'INVALID_TRANSITION'),
      },
    })
    await screen.findByText('Carla Dias')
    fireEvent.click(screen.getByRole('button', { name: 'Informar valor da consulta de Carla Dias' }))
    const dialog = await screen.findByRole('dialog', { name: 'Valor recebido' })
    fireEvent.change(await within(dialog).findByLabelText('Valor'), { target: { value: '200' } })
    fireEvent.click(within(dialog).getByRole('button', { name: 'Salvar valor' }))

    expect(await screen.findByText('Esta consulta foi atualizada por outra pessoa. A lista foi atualizada.')).toBeTruthy()
    await waitFor(() => expect(api.callsTo(MISSING).length).toBeGreaterThanOrEqual(2))
  })
})

describe('Financeiro: consultas sem valor, mais de uma página (50 por página)', () => {
  const page = ({ url }) =>
    json({
      data: url.includes('cursor=m2')
        ? { appointments: [done({ id: 'a10', patient: { type: 'ACCOUNT', name: 'Dora Reis', phone: '+5583988081231' } })], nextCursor: null }
        : { appointments: [done()], nextCursor: 'm2' },
    })

  it('com mais páginas, o título diz que há mais e "Carregar mais consultas" soma a seguinte, pelo cursor', async () => {
    const { api } = renderFinance({ routes: { [MISSING]: page } })

    expect(await screen.findByRole('heading', { level: 2, name: 'Consultas sem valor informado (1 ou mais)' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Carregar mais consultas' }))

    expect(await screen.findByText('Dora Reis')).toBeTruthy()
    expect(screen.getByText('Carla Dias')).toBeTruthy()
    expect(query(api, MISSING).get('cursor')).toBe('m2')
    expect(query(api, MISSING).get('month')).toBe('2026-11')
    expect(screen.queryByRole('button', { name: 'Carregar mais consultas' })).toBeNull()
    expect(screen.getByRole('heading', { level: 2, name: 'Consultas sem valor informado (2)' })).toBeTruthy()
  })

  it('falha ao carregar mais: avisa e mantém a lista e o botão', async () => {
    renderFinance({ routes: { [MISSING]: ({ url }) => (url.includes('cursor=') ? apiError(500, 'INTERNAL_ERROR') : page({ url })) } })
    await screen.findByText('Carla Dias')

    fireEvent.click(screen.getByRole('button', { name: 'Carregar mais consultas' }))

    expect(await screen.findByText('Não foi possível carregar mais consultas.')).toBeTruthy()
    expect(screen.getByText('Carla Dias')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Carregar mais consultas' })).toBeTruthy()
  })

  it('trocar o mês descarta as páginas extras', async () => {
    renderFinance({ routes: { [MISSING]: page } })
    await screen.findByText('Carla Dias')
    fireEvent.click(screen.getByRole('button', { name: 'Carregar mais consultas' }))
    await screen.findByText('Dora Reis')

    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))

    await waitFor(() => expect(screen.queryByText('Dora Reis')).toBeNull())
    expect(await screen.findByText('Carla Dias')).toBeTruthy()
  })
})

describe('Financeiro: mais de uma página', () => {
  it('"Carregar mais" soma a página seguinte (cursor único)', async () => {
    const { api } = renderFinance({
      routes: {
        [ENTRIES]: ({ url }) =>
          json({
            data: url.includes('cursor=c1')
              ? { entries: [manual({ id: 'e5', description: 'Segunda página' })], nextCursor: null }
              : { entries: [manual()], nextCursor: 'c1' },
          }),
      },
    })
    await screen.findByText('Luvas')

    fireEvent.click(screen.getByRole('button', { name: 'Carregar mais' }))

    expect(await screen.findByText('Segunda página')).toBeTruthy()
    expect(screen.getByText('Luvas')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
    expect(api.callsTo(ENTRIES)[1][0]).toContain('cursor=c1')
  })
})

describe('Financeiro: foco e lista depois de agir', () => {
  it('criar um lançamento: a folha some e o foco volta ao botão "Novo lançamento"', async () => {
    renderFinance({ routes: { [CREATE]: () => json({ data: { entry: manual({ id: 'e3' }) } }, { status: 201 }) } })
    await screen.findByText('Luvas')
    const open = screen.getAllByRole('button', { name: 'Novo lançamento' })[0]
    open.focus()
    fireEvent.click(open)
    const dialog = await screen.findByRole('dialog', { name: 'Novo lançamento' })
    fireEvent.change(within(dialog).getByLabelText('Valor'), { target: { value: '500' } })
    fireEvent.change(within(dialog).getByLabelText('Data'), { target: { value: '2026-11-20' } })
    fireEvent.change(within(dialog).getByLabelText('Categoria'), { target: { value: 'Divulgação' } })
    // O foco estava num campo da folha; sem ela, o jsdom o deixa no <body>.
    within(dialog).getByLabelText('Descrição').focus()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Criar lançamento' }))

    expect(await screen.findByText('Lançamento criado.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(open))
  })

  it('apagar: os lançamentos seguem na tela durante o recarregamento (aria-busy) e, sem o botão, o foco vai ao título', async () => {
    let deleted = false
    let release
    renderFinance({
      routes: {
        [ENTRIES]: () =>
          deleted
            ? new Promise((resolve) => (release = () => resolve(json({ data: { entries: [linked()], nextCursor: null } }))))
            : json({ data: { entries: [manual(), linked()], nextCursor: null } }),
        'DELETE /api/admin/finance/entries/e1': () => {
          deleted = true
          return noContent()
        },
      },
    })
    await screen.findByText('Luvas')
    const remove = screen.getByRole('button', { name: 'Apagar o lançamento: Luvas' })
    remove.focus()

    fireEvent.click(remove)
    fireEvent.click(within(screen.getByRole('dialog', { name: 'Apagar este lançamento?' })).getByRole('button', { name: 'Apagar lançamento' }))

    expect(await screen.findByText('Lançamento apagado.')).toBeTruthy()
    await waitFor(() => expect(release).toBeTypeOf('function'))
    expect(remove.isConnected).toBe(true)
    expect(document.querySelector('#finance-entries').closest('section').getAttribute('aria-busy')).toBe('true')
    expect(document.querySelectorAll('.skeleton')).toHaveLength(0)

    await act(async () => release())

    await waitFor(() => expect(remove.isConnected).toBe(false))
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1, name: 'Financeiro' })))
  })
})
