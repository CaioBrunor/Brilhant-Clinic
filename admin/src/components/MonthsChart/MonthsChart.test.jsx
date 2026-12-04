// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { dashboardData, monthTotal } from '../../test/sales.js'
import { MonthsChart } from './MonthsChart.jsx'

afterEach(cleanup)

const plain = (text) => text.replace(/ /g, ' ')

function renderChart({ partial = true, laterEntries = false, ...overrides } = {}) {
  render(<MonthsChart dashboard={dashboardData(overrides)} partial={partial} laterEntries={laterEntries} />)

  return screen.getByRole('group', { name: /^Gráfico de colunas/ })
}

const heading = () => document.querySelector('.chart-readout__heading').textContent
const values = () => [...document.querySelectorAll('.chart-readout__value')].map((value) => plain(value.textContent))
const announcement = () => plain(document.querySelector('output').textContent)
const labels = () => [...document.querySelectorAll('.chart-axis__label')].map((text) => text.textContent)
const press = (group, key) => fireEvent.keyDown(group, { key })

describe('gráfico 2: seis meses', () => {
  it('em repouso mostra o mês escolhido; no mês em andamento diz "até 29/11"', () => {
    renderChart()

    expect(heading()).toBe('novembro de 2026 (até 29/11)')
    expect(values()).toEqual(['R$ 9.200,00', 'R$ 3.100,00', 'R$ 6.100,00'])
  })

  it('em mês fechado não diz "até"', () => {
    renderChart({ partial: false })

    expect(heading()).toBe('novembro de 2026')
    expect(screen.getByText(/^Receita, gastos e lucro de junho a novembro de 2026\. Valores em reais\.$/)).toBeTruthy()
  })

  it('o subtítulo do mês em andamento avisa que o último mês vai só até o dia de hoje', () => {
    renderChart()

    expect(
      screen.getByText(
        'Receita, gastos e lucro de junho a novembro de 2026. Valores em reais. O último mês vai só até 29/11.',
      ),
    ).toBeTruthy()
  })

  it('com lançamentos de data futura, o mês em andamento perde o "até" na leitura, no resumo e na tabela', () => {
    const group = renderChart({ laterEntries: true })

    expect(heading()).toBe('novembro de 2026')
    expect(document.body.textContent).not.toMatch(/até 29\/11|só até/)
    expect(plain(document.getElementById(group.getAttribute('aria-describedby')).textContent)).toContain('Em novembro: receita')
    press(group, 'End')
    expect(announcement()).toBe('novembro de 2026: receita R$ 9.200,00, gastos R$ 3.100,00, lucro R$ 6.100,00.')
  })

  it('a área é um único ponto de Tab, nomeada e ligada ao resumo em texto', () => {
    const group = renderChart()

    expect(group.tabIndex).toBe(0)
    expect(group.getAttribute('aria-roledescription')).toBe('gráfico')
    expect(group.getAttribute('aria-label')).toBe(
      'Gráfico de colunas: receita, gastos e lucro por mês. Use as setas para ver cada mês.',
    )
    expect(plain(document.getElementById(group.getAttribute('aria-describedby')).textContent)).toBe(
      'Seis meses, de junho a novembro de 2026. Em novembro (até 29/11): receita R$ 9.200,00, gastos R$ 3.100,00, lucro R$ 6.100,00. Todos os meses estão na tabela.',
    )
  })

  it('setas, Home, End e Esc andam entre os meses e anunciam', () => {
    const group = renderChart()

    press(group, 'ArrowLeft')
    expect(heading()).toBe('outubro de 2026')
    expect(values()).toEqual(['R$ 10.000,00', 'R$ 4.000,00', 'R$ 6.000,00'])
    expect(announcement()).toBe('outubro de 2026: receita R$ 10.000,00, gastos R$ 4.000,00, lucro R$ 6.000,00.')

    press(group, 'Home')
    expect(heading()).toBe('junho de 2026')
    press(group, 'ArrowLeft')
    expect(heading()).toBe('junho de 2026')

    press(group, 'End')
    expect(announcement()).toBe(
      'novembro de 2026, até 29/11: receita R$ 9.200,00, gastos R$ 3.100,00, lucro R$ 6.100,00.',
    )

    press(group, 'ArrowLeft')
    press(group, 'Escape')
    expect(heading()).toBe('novembro de 2026 (até 29/11)')
  })

  it('o mouse escolhe o mês pelo grupo em que está e volta ao último ao sair', () => {
    const group = renderChart()
    group.getBoundingClientRect = () => ({ left: 0, right: 640, top: 0, bottom: 300, width: 640, height: 300 })

    fireEvent.pointerMove(group, { clientX: 0, pointerType: 'mouse' })
    expect(heading()).toBe('junho de 2026')

    fireEvent.pointerLeave(group, { pointerType: 'mouse' })
    expect(heading()).toBe('novembro de 2026 (até 29/11)')
  })

  it('desenha colunas só para valores diferentes de zero, três por mês, cada uma com a cor da série', () => {
    const group = renderChart()

    // jul, set, out e nov têm lançamentos; jun e ago estão vazios (o grupo fica sem colunas).
    expect(group.querySelectorAll('path.chart-column')).toHaveLength(12)
    expect(group.querySelectorAll('path.chart-column--revenue')).toHaveLength(4)
    expect(group.querySelectorAll('path.chart-column--expense')).toHaveLength(4)
    expect(group.querySelectorAll('path.chart-column--profit')).toHaveLength(4)
  })

  it('o mês escolhido e o ativo ganham faixa por trás, sem apagar nenhuma coluna', () => {
    const group = renderChart()

    expect(group.querySelectorAll('.months-chart__band')).toHaveLength(1)
    press(group, 'ArrowLeft')
    press(group, 'ArrowLeft')

    expect(group.querySelectorAll('.months-chart__band')).toHaveLength(2)
    expect(group.querySelectorAll('path.chart-column')).toHaveLength(12)
    expect(group.querySelectorAll('.chart-axis__label--current')).toHaveLength(2)
  })

  it('o eixo X tem as três letras do mês e o ano só no primeiro grupo', () => {
    renderChart()

    expect(labels().filter((text) => /^\D/.test(text))).toEqual(['jun', 'jul', 'ago', 'set', 'out', 'nov'])
    expect(labels().filter((text) => /^\d/.test(text))).toEqual(['2026'])
  })

  it('o ano aparece de novo em todo janeiro', () => {
    renderChart({
      month: '2027-01',
      throughDate: '2027-01-20',
      months: [
        monthTotal('2026-08', 1000, 500),
        monthTotal('2026-09', 1000, 500),
        monthTotal('2026-10', 1000, 500),
        monthTotal('2026-11', 1000, 500),
        monthTotal('2026-12', 1000, 500),
        monthTotal('2027-01', 1000, 500),
      ],
    })

    expect(labels().filter((text) => /^\d/.test(text))).toEqual(['2026', '2027'])
    expect(heading()).toBe('janeiro de 2027 (até 20/01)')
    expect(screen.getAllByText(/de agosto de 2026 a janeiro de 2027/).length).toBeGreaterThan(0)
  })

  it('lucro negativo: a coluna sai do zero para baixo', () => {
    const group = renderChart({
      months: [
        monthTotal('2026-06', 0, 0),
        monthTotal('2026-07', 0, 0),
        monthTotal('2026-08', 0, 0),
        monthTotal('2026-09', 0, 0),
        monthTotal('2026-10', 100000, 0),
        monthTotal('2026-11', 10000, 90000),
      ],
    })

    const profit = [...group.querySelectorAll('path.chart-column--profit')].at(-1)
    const zeroLine = group.querySelector('line.chart-baseline')
    const zeroY = Number(zeroLine.getAttribute('y1'))

    expect(Number(profit.getAttribute('d').match(/^M[\d.]+,([\d.]+)/)[1])).toBeCloseTo(zeroY, 0)
    expect([...document.querySelectorAll('.chart-grid__label')].some((text) => text.textContent.startsWith('−R$'))).toBe(true)
  })

  it('para cores forçadas, Gastos e Lucro levam textura de hachura (45° e 135°) e a chave da legenda também', () => {
    const group = renderChart()

    expect(group.querySelectorAll('pattern')).toHaveLength(2)
    expect(group.querySelectorAll('path.chart-column__texture')).toHaveLength(8)
    expect(document.querySelectorAll('.chart-readout__key .chart-column__texture')).toHaveLength(2)
    const ids = [...group.querySelectorAll('pattern')].map((pattern) => pattern.id)
    expect(ids.every((id) => /^[\w-]+$/.test(id))).toBe(true)
    expect(group.querySelector('path.chart-column__texture').getAttribute('fill')).toMatch(/^url\(#[\w-]+\)$/)
  })

  it('mês sem lançamentos dentro dos seis: o rótulo continua e a tabela diz R$ 0,00', () => {
    renderChart()

    expect(labels()).toContain('jun')
    const table = screen.getByRole('table', { hidden: true })
    const june = within(table).getByRole('row', { name: /junho de 2026/ })

    expect(within(june).getAllByRole('cell').map((cell) => plain(cell.textContent))).toEqual([
      'R$ 0,00',
      'R$ 0,00',
      'R$ 0,00',
    ])
  })

  it('tabela alternativa: o mês em andamento diz "até 29/11"', () => {
    renderChart()

    const rows = within(screen.getByRole('table', { hidden: true })).getAllByRole('row')

    expect(rows).toHaveLength(7)
    expect(within(rows.at(-1)).getByRole('rowheader').textContent).toBe('novembro de 2026 (até 29/11)')
  })

  it('sem nenhum lançamento nos seis meses: "Nenhum lançamento neste mês."', () => {
    render(
      <MonthsChart
        dashboard={dashboardData({
          months: ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11'].map((month) => monthTotal(month, 0, 0)),
        })}
        partial
      />,
    )

    expect(screen.queryByRole('group', { name: /^Gráfico de colunas/ })).toBeNull()
    expect(screen.getByText('Nenhum lançamento neste mês.')).toBeTruthy()
  })
})
