// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOW, renderRoute } from '../../test/agenda.jsx'
import { apiError, json, OWNER, RECEPTION, stubApi } from '../../test/api.js'
import { IndicatorsPage } from './IndicatorsPage.jsx'

const OPERATIONAL = 'GET /api/admin/indicators'
const FINANCE = 'GET /api/admin/finance/indicators'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

const plain = (text) => text.replace(/ /g, ' ')

const operational = (overrides = {}) => ({
  attendances: {
    total: 42,
    byProfessional: [
      { professionalId: 'p1', name: 'Brunna Emanuelly', count: 30 },
      { professionalId: 'p2', name: 'Ana Costa', count: 8 },
      { professionalId: 'p3', name: 'Carlos Lima', count: 3 },
      { professionalId: 'p4', name: 'Dora Reis', count: 1 },
    ],
  },
  absenteeism: { noShow: 3, expected: 40, percent: 8, withoutOutcome: 2 },
  cancellations: { byPatient: 4, byClinic: 1 },
  stockTurnover: { restocks: 3, byItem: [{ itemId: 'i1', name: 'Toxina', restocks: 3 }] },
  nps: { responses: 12, score: 42, promoters: 7, detractors: 2 },
  returnRate: { attendedPatients: 40, returningPatients: 14, percent: 35 },
  ...overrides,
})

const finance = (overrides = {}) => ({
  revenueCents: 1234567,
  missingIncomeCount: 3,
  expenseCents: 400000,
  fixedExpenseCents: 150000,
  variableExpenseCents: 250000,
  profitCents: 834567,
  roiCentsPerReal: 150,
  marketingCents: 85000,
  newPatients: 10,
  cacCents: 8500,
  ...overrides,
})

const monthly = (month, previousMonth, current, previous) => ({ data: { month, previousMonth, timeZone: 'America/Fortaleza', current, previous } })

function renderPage(staff, routes, entry = '/indicadores') {
  const api = stubApi({
    [OPERATIONAL]: ({ url }) =>
      json(
        String(url).includes('month=2026-10')
          ? monthly('2026-10', '2026-09', operational(), operational())
          : monthly('2026-11', '2026-10', operational(), operational({ attendances: { total: 38, byProfessional: [] } })),
      ),
    [FINANCE]: () => json(monthly('2026-11', '2026-10', finance(), finance({ revenueCents: 1000000 }))),
    ...routes,
  })

  renderRoute(<IndicatorsPage />, { staff, path: '/indicadores', entry })

  return api
}

const urlsTo = (api, key) => api.callsTo(key).map(([url]) => String(url))
const group = (name) => screen.getByRole('region', { name })
const card = (name) => screen.getByRole('article', { name })

describe('Indicadores da proprietária', () => {
  it('mostra os três grupos, com 4 + 4 + 3 cartões', async () => {
    renderPage(OWNER)

    expect(await screen.findByRole('heading', { level: 1, name: 'Indicadores' })).toBeTruthy()
    await waitFor(() => expect(within(group('Financeiros')).getAllByRole('article')).toHaveLength(4))
    expect(within(group('Operacionais')).getAllByRole('article')).toHaveLength(4)
    expect(within(group('Comerciais')).getAllByRole('article')).toHaveLength(3)
  })

  it('o financeiro mostra os reais, o aviso das consultas sem valor e o mês anterior', async () => {
    renderPage(OWNER)

    const revenue = await screen.findByRole('article', { name: 'Receita' })

    expect(plain(revenue.textContent)).toContain('R$ 12.345,67')
    expect(revenue.textContent).toContain('3 consultas realizadas ainda sem valor')
    expect(plain(revenue.textContent)).toContain('Em outubro: R$ 10.000,00')
    expect(plain(card('Retorno sobre os gastos (ROI)').textContent)).toContain('Para cada R$ 1 gasto no mês, sobraram R$ 1,50 de lucro')
  })

  it('o custo por paciente novo fica nos Comerciais, com a nota fixa', async () => {
    renderPage(OWNER)

    const cac = await screen.findByRole('article', { name: 'Custo por paciente novo (CAC)' })

    expect(within(group('Comerciais')).getByRole('article', { name: 'Custo por paciente novo (CAC)' })).toBe(cac)
    expect(plain(cac.textContent)).toContain('R$ 85,00')
    expect(within(group('Comerciais')).getByText('Contam só as consultas registradas no sistema.')).toBeTruthy()
  })

  it('o mês aberto mostra "N respostas até agora" e nunca a nota do NPS, mesmo que a API a mande', async () => {
    renderPage(OWNER)

    const nps = await screen.findByRole('article', { name: 'Recomendação dos pacientes (NPS)' })

    expect(nps.textContent).toContain('12 respostas até agora')
    expect(nps.textContent).toContain('Sem dado')
    // O 42 do cartão é só o do mês anterior (outubro, já encerrado), nunca o número grande.
    expect(nps.querySelector('.indicator-card__value').textContent).not.toContain('42')
  })

  it('um mês encerrado com 5 respostas ou mais mostra a nota', async () => {
    renderPage(OWNER, {
      [FINANCE]: () => json(monthly('2026-10', '2026-09', finance(), finance())),
    }, '/indicadores?mes=2026-10')

    const nps = await screen.findByRole('article', { name: 'Recomendação dos pacientes (NPS)' })

    expect(nps.textContent).toContain('42')
    expect(nps.textContent).toContain('De 12 respostas, 7 dariam nota 9 ou 10')
  })

  it('o mês vem da URL, pede os dois conjuntos desse mês e não oferece o futuro', async () => {
    const api = renderPage(OWNER, undefined, '/indicadores?mes=2026-10')

    await screen.findByRole('article', { name: 'Receita' })

    expect(urlsTo(api, OPERATIONAL)[0]).toContain('month=2026-10')
    expect(urlsTo(api, FINANCE)[0]).toContain('month=2026-10')
    expect(screen.getByText('outubro de 2026')).toBeTruthy()
  })

  it('um mês inventado ou futuro na URL volta ao mês atual', async () => {
    const api = renderPage(OWNER, undefined, '/indicadores?mes=2027-01')

    await screen.findByRole('article', { name: 'Receita' })

    expect(urlsTo(api, OPERATIONAL)[0]).toContain('month=2026-11')
    expect(screen.getByText('novembro de 2026')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Próximo mês' }).disabled).toBe(true)
  })

  it('trocar o mês recarrega os dois conjuntos', async () => {
    const api = renderPage(OWNER)
    await screen.findByRole('article', { name: 'Receita' })

    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))

    await waitFor(() => expect(screen.getByText('outubro de 2026')).toBeTruthy())
    await waitFor(() => expect(urlsTo(api, OPERATIONAL).some((url) => url.includes('month=2026-10'))).toBe(true))
    expect(urlsTo(api, FINANCE).some((url) => url.includes('month=2026-10'))).toBe(true)
  })

  it('a lista de atendimentos mostra 3 linhas e o resto sai de "Mostrar todos (4)"', async () => {
    renderPage(OWNER)

    const attendances = await screen.findByRole('article', { name: 'Atendimentos realizados' })

    expect(within(attendances).queryByText('Dora Reis')).toBeNull()

    const more = within(attendances).getByRole('button', { name: 'Mostrar todos (4)' })
    expect(more.getAttribute('aria-expanded')).toBe('false')

    fireEvent.click(more)

    expect(within(attendances).getByText('Dora Reis')).toBeTruthy()
    expect(within(attendances).getByRole('button', { name: 'Mostrar menos' }).getAttribute('aria-expanded')).toBe('true')
  })

  it('o erro dos financeiros não derruba os outros grupos, e "Tentar novamente" repete só a chamada deles', async () => {
    let attempt = 0
    const api = renderPage(OWNER, {
      [FINANCE]: () => (attempt++ === 0 ? apiError(500, 'INTERNAL_ERROR') : json(monthly('2026-11', '2026-10', finance(), finance()))),
    })

    expect(await screen.findByText('Não foi possível carregar os indicadores financeiros.')).toBeTruthy()
    expect(await within(group('Operacionais')).findAllByRole('article')).toHaveLength(4)

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByRole('article', { name: 'Receita' })).toBeTruthy()
    expect(api.callsTo(OPERATIONAL)).toHaveLength(1)
  })

  it('indicador sem base mostra "—" (lido como "Sem dado") e a frase diz o motivo, nunca um zero', async () => {
    renderPage(OWNER, {
      [OPERATIONAL]: () =>
        json(
          monthly(
            '2026-11',
            '2026-10',
            operational({ absenteeism: { noShow: 0, expected: 0, percent: null, withoutOutcome: 0 } }),
            operational(),
          ),
        ),
      [FINANCE]: () => json(monthly('2026-11', '2026-10', finance({ expenseCents: 0, roiCentsPerReal: null }), finance())),
    })

    const absenteeism = await screen.findByRole('article', { name: 'Faltas (absenteísmo)' })
    expect(within(absenteeism).getByText('—')).toBeTruthy()
    expect(within(absenteeism).getByText('Sem dado')).toBeTruthy()
    expect(within(absenteeism).getByText('Nenhuma consulta com resultado no mês.')).toBeTruthy()

    const roi = await screen.findByRole('article', { name: 'Retorno sobre os gastos (ROI)' })
    expect(within(roi).getByText('—')).toBeTruthy()
    expect(within(roi).getByText('Sem gastos lançados no mês.')).toBeTruthy()
  })

  it('cada cartão operacional traz título, número, frase e o mês anterior', async () => {
    renderPage(OWNER)

    const attendances = await screen.findByRole('article', { name: 'Atendimentos realizados' })

    expect(within(attendances).getByText('42')).toBeTruthy()
    expect(within(attendances).getByText('Consultas marcadas como realizadas no mês.')).toBeTruthy()
    expect(within(attendances).getByText('Em outubro: 38')).toBeTruthy()
  })

  it('o erro dos operacionais não derruba os financeiros', async () => {
    renderPage(OWNER, { [OPERATIONAL]: () => apiError(500, 'INTERNAL_ERROR') })

    expect(await screen.findByRole('article', { name: 'Receita' })).toBeTruthy()
    expect((await screen.findAllByText('Não foi possível carregar os indicadores.')).length).toBeGreaterThan(0)
  })
})

describe('Indicadores da recepção', () => {
  it('não vê o grupo Financeiros nem o CAC e nunca chama /finance/indicators', async () => {
    const api = renderPage(RECEPTION, {
      // Resposta "maldosa": a rota sem dinheiro traz dinheiro mesmo assim.
      [OPERATIONAL]: () =>
        json(monthly('2026-11', '2026-10', { ...operational(), revenueCents: 987654, cacCents: 987654 }, operational())),
    })

    expect(await screen.findByRole('heading', { level: 1, name: 'Indicadores' })).toBeTruthy()
    await waitFor(() => expect(within(group('Operacionais')).getAllByRole('article')).toHaveLength(4))

    expect(screen.queryByRole('region', { name: 'Financeiros' })).toBeNull()
    expect(within(group('Comerciais')).getAllByRole('article')).toHaveLength(2)
    expect(screen.queryByRole('article', { name: /Custo por paciente novo/ })).toBeNull()
    expect(api.callsTo(FINANCE)).toHaveLength(0)
    expect(api.fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.includes('/finance'))).toEqual([])
    expect(document.body.textContent).not.toMatch(/R\$|987654|9\.876|Receita|Lucro|Gastos/)
  })

  it('abrir um mês antigo pelo endereço também só chama a rota sem dinheiro, e o Financeiro não aparece', async () => {
    const api = renderPage(RECEPTION, undefined, '/indicadores?mes=2026-10')

    await screen.findByRole('article', { name: 'Atendimentos realizados' })

    expect(urlsTo(api, OPERATIONAL)[0]).toContain('month=2026-10')
    expect(api.callsTo(FINANCE)).toHaveLength(0)
    expect(screen.queryByRole('region', { name: 'Financeiros' })).toBeNull()
    expect(screen.queryByRole('article', { name: /Custo por paciente novo/ })).toBeNull()
  })

  it('o mês anterior também só chama a rota sem dinheiro', async () => {
    const api = renderPage(RECEPTION)
    await screen.findByRole('article', { name: 'Atendimentos realizados' })

    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }))

    await waitFor(() => expect(urlsTo(api, OPERATIONAL).some((url) => url.includes('month=2026-10'))).toBe(true))
    expect(api.callsTo(FINANCE)).toHaveLength(0)
  })
})

describe('Indicadores: grade de cartões', () => {
  it('os três grupos usam a grade (18 rem no mínimo, até 4 colunas, definido no CSS da tela)', async () => {
    renderPage(OWNER)
    await waitFor(() => expect(within(group('Financeiros')).getAllByRole('article')).toHaveLength(4))

    for (const name of ['Financeiros', 'Operacionais', 'Comerciais']) {
      const grid = group(name).querySelector('.indicators-page__grid')

      expect(grid.className, name).toBe('indicators-page__grid card-grid card-grid--even')
    }
  })
})
