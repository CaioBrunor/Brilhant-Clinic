// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { renderRoute } from '../../test/agenda.jsx'
import { apiError, json, OWNER, stubApi } from '../../test/api.js'
import { dashboardData, emptyDashboardData, monthDaily, monthTotal, SALES_NOW } from '../../test/sales.js'
import { SalesPage } from './SalesPage.jsx'

const DASHBOARD = 'GET /api/admin/finance/dashboard'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(SALES_NOW)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const plain = (text) => text.replace(/ /g, ' ')

// Outubro, fechado: 31 dias e os seis meses terminam nele.
const october = (overrides = {}) =>
  dashboardData({
    month: '2026-10',
    throughDate: '2026-10-31',
    totals: { revenueCents: 1000000, expenseCents: 400000, profitCents: 600000, fixedExpenseCents: 0, variableExpenseCents: 400000 },
    daily: monthDaily('2026-10', 31),
    months: [
      monthTotal('2026-05', 0, 0),
      monthTotal('2026-06', 0, 0),
      monthTotal('2026-07', 300000, 100000),
      monthTotal('2026-08', 0, 0),
      monthTotal('2026-09', 600000, 300000),
      monthTotal('2026-10', 1000000, 400000),
    ],
    ...overrides,
  })

function renderPage(data = dashboardData(), { entry = '/vendas', routes = {} } = {}) {
  const api = stubApi({
    [DASHBOARD]: () => json({ data }),
    ...routes,
  })

  renderRoute(<SalesPage />, { staff: OWNER, path: '/vendas', entry })

  return api
}

const chart = (name) => screen.getByRole('region', { name })
const urlsTo = (api) => api.callsTo(DASHBOARD).map(([url]) => String(url))

describe('Vendas: o mês em andamento', () => {
  it('mostra o título, o aviso de "até 29/11" e os três totais com a comparação em palavras', async () => {
    renderPage()

    expect(await screen.findByRole('heading', { level: 1, name: 'Vendas' })).toBeTruthy()
    expect(await screen.findByText('Mês em andamento: valores até 29/11.')).toBeTruthy()

    const revenue = screen.getByRole('article', { name: 'Receita' })
    expect(plain(within(revenue).getByText(/^R\$ 9\.200,00$/).textContent)).toBe('R$ 9.200,00')
    expect(within(revenue).getByText('Mês em andamento, até 29/11.')).toBeTruthy()
    expect(plain(within(revenue).getByText(/^Em outubro, mês inteiro/).textContent)).toBe(
      'Em outubro, mês inteiro: R$ 10.000,00',
    )
    expect(plain(within(screen.getByRole('article', { name: 'Gastos' })).getByText(/^R\$ 3\.100,00$/).textContent)).toBe(
      'R$ 3.100,00',
    )
    expect(within(screen.getByRole('article', { name: 'Lucro' })).getByText('Receita menos gastos.')).toBeTruthy()
  })

  it('o contorno de títulos tem os totais e os quatro gráficos, nesta ordem', async () => {
    renderPage()
    await screen.findByRole('article', { name: 'Receita' })

    expect(screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent)).toEqual([
      'Totais do mês',
      'Receita, gastos e lucro, dia a dia',
      'Últimos 6 meses',
      'Receita por procedimento',
      'Gastos por categoria',
    ])
  })

  it('não tem o aviso de "registro interno" nem fala em pagamento', async () => {
    renderPage()
    await screen.findByRole('article', { name: 'Receita' })

    expect(document.body.textContent).not.toMatch(/Registro interno|cobrança|pago|previs/i)
  })
})

describe('Vendas: mês fechado e troca de mês', () => {
  it('um mês passado compara com o anterior e não tem a linha de mês em andamento', async () => {
    renderPage(october(), { entry: '/vendas?mes=2026-10' })

    const revenue = await screen.findByRole('article', { name: 'Receita' })

    expect(plain(within(revenue).getByText(/a mais do que em setembro/).textContent)).toBe(
      'R$ 4.000,00 a mais do que em setembro.',
    )
    expect(screen.queryByText(/Mês em andamento/)).toBeNull()
    expect(screen.getByText('Soma dos lançamentos de 1 a 31 de outubro. Valores em reais.')).toBeTruthy()
  })

  it('trocar de mês volta ao esqueleto e busca o mês novo, sem mostrar os números do anterior', async () => {
    const api = renderPage(dashboardData(), {
      routes: { [DASHBOARD]: ({ url }) => json({ data: url.includes('month=2026-10') ? october() : dashboardData() }) },
    })
    await screen.findByRole('article', { name: 'Receita' })

    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))

    expect(screen.queryByRole('article', { name: 'Receita' })).toBeNull()
    expect(screen.getByText('Carregando as vendas do mês')).toBeTruthy()
    await screen.findByRole('article', { name: 'Receita' })
    expect(urlsTo(api)).toEqual([
      '/api/admin/finance/dashboard?month=2026-11',
      '/api/admin/finance/dashboard?month=2026-10',
    ])
    expect(within(screen.getByRole('navigation', { name: 'Mês' })).getByText('outubro de 2026')).toBeTruthy()
  })

  it('nunca pede um mês futuro: o endereço com mês futuro volta ao atual e "Próximo mês" fica desabilitado', async () => {
    const api = renderPage(dashboardData(), { entry: '/vendas?mes=2027-03' })
    await screen.findByRole('article', { name: 'Receita' })

    expect(urlsTo(api)).toEqual(['/api/admin/finance/dashboard?month=2026-11'])
    expect(screen.getByRole('button', { name: 'Próximo mês' }).disabled).toBe(true)
  })
})

describe('Vendas: carregando e erro', () => {
  it('enquanto carrega, a região fica ocupada e há esqueletos dos totais e dos quatro gráficos', async () => {
    renderPage(dashboardData(), { routes: { [DASHBOARD]: () => new Promise(() => {}) } })

    expect(await screen.findByText('Carregando as vendas do mês')).toBeTruthy()
    expect(document.querySelector('[aria-busy="true"]')).toBeTruthy()
    expect(document.querySelectorAll('.sales-page__totals > .sales-page__skeleton')).toHaveLength(3)
    expect(document.querySelectorAll('.sales-page__charts > .sales-page__skeleton')).toHaveLength(4)
    expect(screen.queryByRole('article')).toBeNull()
  })

  it('falha: aviso de erro, foco na região e "Tentar novamente" refaz a busca', async () => {
    let attempts = 0
    renderPage(dashboardData(), {
      routes: {
        [DASHBOARD]: () => {
          attempts += 1
          return attempts === 1 ? apiError(500, 'UNEXPECTED_ERROR') : json({ data: dashboardData() })
        },
      },
    })

    expect(await screen.findByText('Não foi possível carregar as vendas.')).toBeTruthy()
    expect(screen.queryByRole('article')).toBeNull()
    await waitFor(() => expect(document.activeElement.className).toBe('sales-page__body'))

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByRole('article', { name: 'Receita' })).toBeTruthy()
    expect(screen.queryByText('Não foi possível carregar as vendas.')).toBeNull()
  })

  it('falha sem conexão: diz que as vendas voltam com a conexão e o botão fica desabilitado', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderPage(dashboardData(), { routes: { [DASHBOARD]: () => apiError(500, 'UNEXPECTED_ERROR') } })

    expect(await screen.findByText('Sem conexão. As vendas voltam quando a conexão voltar.')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Tentar novamente' }).disabled).toBe(true)
  })
})

describe('Vendas: consultas sem valor', () => {
  it('avisa quantas consultas estão sem valor, com o link para o Financeiro do mês', async () => {
    renderPage(dashboardData({ missingIncomeCount: 3 }))

    const notice = await screen.findByText('3 consultas concluídas sem valor informado: a receita pode estar incompleta.')
    const link = within(notice.closest('.notice')).getByRole('link', { name: 'Informar no Financeiro' })

    expect(link.getAttribute('href')).toBe('/financeiro?mes=2026-11')
    expect(screen.getByRole('article', { name: 'Receita' })).toBeTruthy()
  })

  it('no singular', async () => {
    renderPage(october({ missingIncomeCount: 1 }), { entry: '/vendas?mes=2026-10' })

    expect(await screen.findByText('1 consulta concluída sem valor informado: a receita pode estar incompleta.')).toBeTruthy()
  })

  it('sem consultas sem valor, não há aviso', async () => {
    renderPage()
    await screen.findByRole('article', { name: 'Receita' })

    expect(screen.queryByText(/sem valor informado/)).toBeNull()
  })
})

describe('Vendas: mês sem lançamentos', () => {
  it('troca tudo por um bloco com o caminho para o Financeiro', async () => {
    renderPage(emptyDashboardData())

    expect(await screen.findByText('Nenhum lançamento em novembro de 2026.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Ir para o Financeiro' }).getAttribute('href')).toBe('/financeiro?mes=2026-11')
    expect(screen.queryByRole('article')).toBeNull()
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull()
  })

  it('o aviso de consultas sem valor continua acima do bloco vazio', async () => {
    renderPage(emptyDashboardData({ missingIncomeCount: 2 }))

    expect(await screen.findByText(/2 consultas concluídas sem valor informado/)).toBeTruthy()
    expect(screen.getByText('Nenhum lançamento em novembro de 2026.')).toBeTruthy()
  })

  it('outros meses com dado: totais em R$ 0,00, gráfico 2 com os meses e os demais com "Nenhum lançamento neste mês."', async () => {
    renderPage(
      emptyDashboardData({
        months: [
          monthTotal('2026-06', 0, 0),
          monthTotal('2026-07', 300000, 100000),
          monthTotal('2026-08', 0, 0),
          monthTotal('2026-09', 600000, 300000),
          monthTotal('2026-10', 1000000, 400000),
          monthTotal('2026-11', 0, 0),
        ],
      }),
    )

    const revenue = await screen.findByRole('article', { name: 'Receita' })
    expect(plain(within(revenue).getByText(/^R\$ 0,00$/).textContent)).toBe('R$ 0,00')
    expect(screen.queryByText('Nenhum lançamento em novembro de 2026.')).toBeNull()
    expect(within(chart('Últimos 6 meses')).queryByText('Nenhum lançamento neste mês.')).toBeNull()
    for (const title of ['Receita, gastos e lucro, dia a dia', 'Receita por procedimento', 'Gastos por categoria']) {
      expect(within(chart(title)).getByText('Nenhum lançamento neste mês.')).toBeTruthy()
    }
  })
})

describe('Vendas: lucro negativo', () => {
  it('mostra o sinal de menos, a frase de prejuízo e a diferença com o mês anterior', async () => {
    renderPage(
      dashboardData({
        totals: { revenueCents: 100000, expenseCents: 150000, profitCents: -50000, fixedExpenseCents: 0, variableExpenseCents: 150000 },
        daily: monthDaily('2026-11', 29, { 3: [100000, 150000] }),
        months: [
          monthTotal('2026-06', 0, 0),
          monthTotal('2026-07', 0, 0),
          monthTotal('2026-08', 0, 0),
          monthTotal('2026-09', 0, 0),
          monthTotal('2026-10', 1000000, 400000),
          monthTotal('2026-11', 100000, 150000),
        ],
      }),
    )

    const profit = await screen.findByRole('article', { name: 'Lucro' })

    expect(plain(within(profit).getByText(/^−R\$ 500,00$/).textContent)).toBe('−R$ 500,00')
    expect(within(profit).getByText('Prejuízo: os gastos passaram da receita.')).toBeTruthy()
    expect(plain(within(profit).getByText(/^Em outubro, mês inteiro: /).textContent)).toBe(
      'Em outubro, mês inteiro: R$ 6.000,00',
    )
    const plot = within(chart('Receita, gastos e lucro, dia a dia')).getByRole('group', { name: /^Gráfico de linhas/ })
    const summary = plain(document.getElementById(plot.getAttribute('aria-describedby')).textContent)
    expect(summary).toContain('lucro −R$ 500,00')
    expect(summary).toContain('O lucro ficou abaixo de zero em parte do mês.')
  })
})

describe('Vendas: receita por procedimento e gastos por categoria', () => {
  it('ordena do maior para o menor e deixa "Ganhos por fora" sempre por último, com a barra vazada', async () => {
    renderPage()
    await screen.findByRole('article', { name: 'Receita' })

    const rows = within(screen.getByRole('list', { name: 'Receita por procedimento' })).getAllByRole('listitem')

    expect(rows.map((row) => row.querySelector('.ranked-bars__name').textContent)).toEqual([
      'Facetas',
      'Clareamento dental',
      'Botox',
      'Ganhos por fora',
    ])
    expect(rows[0].querySelector('.ranked-bars__count').textContent).toBe('3 consultas')
    expect(rows[3].querySelector('.ranked-bars__count').textContent).toBe('2 lançamentos')
    expect(rows[3].querySelector('.ranked-bars__bar--outlined')).toBeTruthy()
    expect(rows[0].querySelector('.ranked-bars__bar--outlined')).toBeNull()
  })

  it('"Ganhos por fora" não aparece quando não há ganho por fora', async () => {
    renderPage(dashboardData({ otherRevenue: { revenueCents: 0, count: 0 } }))
    await screen.findByRole('article', { name: 'Receita' })

    expect(within(screen.getByRole('list', { name: 'Receita por procedimento' })).queryByText('Ganhos por fora')).toBeNull()
  })

  it('categorias: "Sem categoria" para nulo e a etiqueta "Divulgação" só no gasto de divulgação', async () => {
    renderPage()
    await screen.findByRole('article', { name: 'Receita' })

    const rows = within(screen.getByRole('list', { name: 'Gastos por categoria' })).getAllByRole('listitem')

    expect(rows.map((row) => row.querySelector('.ranked-bars__name').firstChild.textContent)).toEqual([
      'Instagram',
      'Material',
      'Sem categoria',
    ])
    expect(within(rows[0]).getByText('Divulgação')).toBeTruthy()
    expect(within(rows[1]).queryByText('Divulgação')).toBeNull()
    expect(within(rows[2]).queryByText('Divulgação')).toBeNull()
  })
})

describe('Vendas: tabelas equivalentes', () => {
  it('cada gráfico tem uma tabela com os mesmos valores do desenho', async () => {
    renderPage()
    await screen.findByRole('article', { name: 'Receita' })

    const days = screen.getByRole('table', { name: 'Receita, gastos e lucro acumulados em cada dia do mês', hidden: true })
    const lastDay = within(days).getAllByRole('row').at(-1)
    expect(within(lastDay).getAllByRole('cell').map((cell) => plain(cell.textContent))).toEqual([
      'R$ 9.200,00',
      'R$ 3.100,00',
      'R$ 6.100,00',
    ])
    expect(within(lastDay).getByRole('rowheader').textContent).toBe('29/11')

    const months = screen.getByRole('table', { name: 'Receita, gastos e lucro de cada um dos seis meses', hidden: true })
    const monthRows = within(months).getAllByRole('row')
    expect(monthRows).toHaveLength(7)
    expect(within(monthRows.at(-1)).getByRole('rowheader').textContent).toBe('novembro de 2026 (até 29/11)')

    const services = screen.getByRole('table', { name: 'Receita de cada procedimento no mês', hidden: true })
    expect(within(services).getAllByRole('rowheader').map((header) => header.textContent)).toEqual([
      'Facetas',
      'Clareamento dental',
      'Botox',
      'Ganhos por fora',
    ])

    const categories = screen.getByRole('table', { name: 'Gasto de cada categoria no mês', hidden: true })
    const instagram = within(categories).getByRole('row', { name: /Instagram/ })
    expect(within(instagram).getAllByRole('cell').map((cell) => plain(cell.textContent))).toEqual(['Sim', 'R$ 1.200,00', 'R$ 400,00', '1', 'R$ 1.600,00'])
  })

  it('a tabela fica num <details> fechado, aberto pelo botão "Ver os números em tabela"', async () => {
    renderPage()
    await screen.findByRole('article', { name: 'Receita' })

    const details = document.querySelectorAll('details.chart-table')

    expect(details).toHaveLength(4)
    expect(details[0].open).toBe(false)
    expect(within(details[0]).getByText('Ver os números em tabela')).toBeTruthy()
  })
})

describe('Vendas: lista longa', () => {
  const manyCategories = Array.from({ length: 10 }, (_, index) => ({
    category: `Categoria ${index + 1}`,
    marketing: false,
    expenseCents: (10 - index) * 1000,
    fixedExpenseCents: 0,
    variableExpenseCents: (10 - index) * 1000,
    count: 1,
  }))

  it('mostra 8 linhas e "Mostrar todos (10)" abre as demais', async () => {
    renderPage(dashboardData({ expenseByCategory: manyCategories }))
    await screen.findByRole('article', { name: 'Receita' })
    const list = screen.getByRole('list', { name: 'Gastos por categoria' })

    expect(within(list).getAllByRole('listitem')).toHaveLength(8)

    const button = screen.getByRole('button', { name: 'Mostrar todos (10)' })
    expect(button.getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(button)

    expect(within(list).getAllByRole('listitem')).toHaveLength(10)
    expect(screen.getByRole('button', { name: 'Mostrar menos' }).getAttribute('aria-expanded')).toBe('true')
  })
})

describe('Vendas: lançamentos com data depois de hoje', () => {
  // Os totais e os seis meses incluem R$ 1.000,00 de receita lançada para depois de 29/11; o dia a dia, não.
  const later = (overrides = {}) =>
    dashboardData({
      totals: { revenueCents: 1020000, expenseCents: 310000, profitCents: 710000, fixedExpenseCents: 0, variableExpenseCents: 310000 },
      months: [...dashboardData().months.slice(0, 5), monthTotal('2026-11', 1020000, 310000)],
      ...overrides,
    })

  it('avisa numa linha só e tira o "até 29/11" da linha do mês, dos cartões e do gráfico dos meses', async () => {
    renderPage(later())

    const notice = await screen.findByText(
      'Há lançamentos com data depois de hoje: eles entram nos totais, mas não no gráfico do dia a dia.',
    )
    expect(notice.closest('.notice').getAttribute('role')).toBe('status')
    expect(screen.queryByText(/^Mês em andamento: valores até/)).toBeNull()

    for (const name of ['Receita', 'Gastos', 'Lucro']) {
      const card = screen.getByRole('article', { name })
      expect(within(card).getByText('Mês em andamento.')).toBeTruthy()
      expect(card.textContent).not.toContain('até 29/11')
    }
    expect(plain(within(screen.getByRole('article', { name: 'Receita' })).getByText(/Em outubro, mês inteiro/).textContent)).toBe(
      'Em outubro, mês inteiro: R$ 10.000,00',
    )
    expect(plain(within(screen.getByRole('article', { name: 'Receita' })).getByText(/^R\$ 10\.200,00$/).textContent)).toBe(
      'R$ 10.200,00',
    )

    const months = chart('Últimos 6 meses')
    expect(months.textContent).not.toMatch(/até 29\/11|só até/)
    expect(within(months).getByText('novembro de 2026', { selector: '.chart-readout__heading' })).toBeTruthy()
    const rows = within(within(months).getByRole('table', { hidden: true })).getAllByRole('row')
    expect(within(rows.at(-1)).getByRole('rowheader').textContent).toBe('novembro de 2026')
  })

  it('só com lançamentos futuros, o gráfico do dia a dia diz "Nenhum lançamento até hoje neste mês."', async () => {
    renderPage(
      later({
        totals: { revenueCents: 500000, expenseCents: 0, profitCents: 500000, fixedExpenseCents: 0, variableExpenseCents: 0 },
        daily: monthDaily('2026-11', 29, {}),
        months: [...dashboardData().months.slice(0, 5), monthTotal('2026-11', 500000, 0)],
      }),
    )

    expect(await screen.findByText('Nenhum lançamento até hoje neste mês.')).toBeTruthy()
    expect(within(chart('Receita, gastos e lucro, dia a dia')).queryByText('Nenhum lançamento neste mês.')).toBeNull()
    expect(screen.getByText(/Há lançamentos com data depois de hoje/)).toBeTruthy()
    expect(screen.getByRole('article', { name: 'Receita' })).toBeTruthy()
    expect(within(chart('Últimos 6 meses')).getByRole('group', { name: /^Gráfico de colunas/ })).toBeTruthy()
  })

  it('despesa lançada para depois de hoje também é detectada', async () => {
    renderPage(later({ totals: { revenueCents: 920000, expenseCents: 350000, profitCents: 570000, fixedExpenseCents: 0, variableExpenseCents: 350000 } }))

    expect(await screen.findByText(/Há lançamentos com data depois de hoje/)).toBeTruthy()
  })

  it('sem lançamento futuro nada muda: sem aviso, com "valores até 29/11" e "até 29/11" nos cartões', async () => {
    renderPage()

    expect(await screen.findByText('Mês em andamento: valores até 29/11.')).toBeTruthy()
    expect(screen.queryByText(/Há lançamentos com data depois de hoje/)).toBeNull()
    expect(within(screen.getByRole('article', { name: 'Receita' })).getByText('Mês em andamento, até 29/11.')).toBeTruthy()
    expect(within(chart('Últimos 6 meses')).getByText('novembro de 2026 (até 29/11)', { selector: '.chart-readout__heading' })).toBeTruthy()
  })

  it('mês fechado não usa este aviso, mesmo que a soma do dia a dia não feche', async () => {
    renderPage(october({ totals: { revenueCents: 1020000, expenseCents: 400000, profitCents: 620000, fixedExpenseCents: 0, variableExpenseCents: 400000 } }), {
      entry: '/vendas?mes=2026-10',
    })
    await screen.findByRole('article', { name: 'Receita' })

    expect(screen.queryByText(/Há lançamentos com data depois de hoje/)).toBeNull()
  })
})

describe('Vendas: botões das tabelas', () => {
  it('os quatro botões dizem de qual gráfico é a tabela, num texto só para leitor de tela', async () => {
    renderPage()
    await screen.findByRole('article', { name: 'Receita' })

    const hidden = [...document.querySelectorAll('.chart-table__summary .visually-hidden')].map((node) => node.textContent)

    expect(hidden).toEqual([
      ': Receita, gastos e lucro, dia a dia',
      ': Últimos 6 meses',
      ': Receita por procedimento',
      ': Gastos por categoria',
    ])
    expect(document.querySelector('.chart-table__summary').textContent).toBe(
      'Ver os números em tabela: Receita, gastos e lucro, dia a dia',
    )
  })
})

describe('Vendas: gastos fixos e variáveis separados', () => {
  it('o cartão de Gastos mostra o total e, embaixo, os fixos e os variáveis', async () => {
    renderPage()
    const card = await screen.findByRole('article', { name: 'Gastos' })

    expect(plain(within(card).getByText('R$ 3.100,00').textContent)).toBe('R$ 3.100,00')
    const rows = [...card.querySelectorAll('.indicator-card__breakdown-row')].map((row) => plain(row.textContent))
    expect(rows).toEqual(['Gastos fixosR$ 1.200,00', 'Gastos variáveisR$ 1.900,00'])
  })

  it('Receita e Lucro não têm a separação', async () => {
    renderPage()

    expect((await screen.findByRole('article', { name: 'Receita' })).querySelector('.indicator-card__breakdown')).toBeNull()
    expect(screen.getByRole('article', { name: 'Lucro' }).querySelector('.indicator-card__breakdown')).toBeNull()
  })

  it('a tabela do gráfico de categorias ganha as colunas "Fixo" e "Variável"', async () => {
    renderPage()
    await screen.findByRole('article', { name: 'Receita' })

    const table = screen.getByRole('table', { name: 'Gasto de cada categoria no mês', hidden: true })

    expect(within(table).getAllByRole('columnheader', { hidden: true }).map((header) => header.textContent)).toEqual([
      'Categoria',
      'Divulgação',
      'Fixo',
      'Variável',
      'Lançamentos',
      'Gasto',
    ])
  })
})
