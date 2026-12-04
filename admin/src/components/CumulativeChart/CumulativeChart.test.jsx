// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { dashboardData, monthDaily } from '../../test/sales.js'
import { CumulativeChart } from './CumulativeChart.jsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const plain = (text) => text.replace(/ /g, ' ')

function renderChart(overrides = {}) {
  render(<CumulativeChart dashboard={dashboardData(overrides)} />)

  return screen.getByRole('group', { name: /^Gráfico de linhas/ })
}

const heading = () => document.querySelector('.chart-readout__heading').textContent
const values = () => [...document.querySelectorAll('.chart-readout__value')].map((value) => plain(value.textContent))
const announcement = () => plain(document.querySelector('output').textContent)
const axisTexts = () => [...document.querySelectorAll('.chart-axis__label')].map((text) => text.textContent)
const press = (group, key, init = {}) => fireEvent.keyDown(group, { key, ...init })
const box = (left) => () => ({ left, right: left + 640, top: 0, bottom: 300, width: 640, height: 300 })

describe('gráfico 1: acumulado dia a dia', () => {
  it('em repouso mostra o último dia, com os três valores acumulados', () => {
    renderChart()

    expect(heading()).toBe('29/11, acumulado até este dia')
    expect(values()).toEqual(['R$ 9.200,00', 'R$ 3.100,00', 'R$ 6.100,00'])
    expect(announcement()).toBe('')
  })

  it('a área é um único ponto de Tab, nomeada e ligada ao resumo em texto', () => {
    const group = renderChart()

    expect(group.tabIndex).toBe(0)
    expect(group.getAttribute('aria-roledescription')).toBe('gráfico')
    expect(group.getAttribute('aria-label')).toBe(
      'Gráfico de linhas: receita, gastos e lucro acumulados dia a dia. Use as setas para ver cada dia.',
    )
    expect(plain(document.getElementById(group.getAttribute('aria-describedby')).textContent)).toContain(
      'Em 29/11, o acumulado do mês é: receita R$ 9.200,00, gastos R$ 3.100,00 e lucro R$ 6.100,00.',
    )
    expect(group.querySelector('svg').getAttribute('aria-hidden')).toBe('true')
  })

  it('setas andam um dia, e a leitura e a região ao vivo dizem o dia', () => {
    const group = renderChart()

    press(group, 'ArrowLeft')
    expect(heading()).toBe('28/11, acumulado até este dia')
    expect(announcement()).toBe('28 de novembro: receita R$ 9.200,00, gastos R$ 3.100,00, lucro R$ 6.100,00.')

    for (let step = 0; step < 9; step += 1) {
      press(group, 'ArrowLeft')
    }
    expect(heading()).toBe('19/11, acumulado até este dia')
    expect(values()).toEqual(['R$ 8.000,00', 'R$ 2.000,00', 'R$ 6.000,00'])

    press(group, 'ArrowRight')
    expect(heading()).toBe('20/11, acumulado até este dia')
  })

  it('Home e End vão ao primeiro e ao último dia; as setas não passam das pontas', () => {
    const group = renderChart()

    press(group, 'Home')
    expect(heading()).toBe('01/11, acumulado até este dia')
    expect(values()).toEqual(['R$ 0,00', 'R$ 0,00', 'R$ 0,00'])
    press(group, 'ArrowLeft')
    expect(heading()).toBe('01/11, acumulado até este dia')

    press(group, 'End')
    expect(heading()).toBe('29/11, acumulado até este dia')
    press(group, 'ArrowRight')
    expect(heading()).toBe('29/11, acumulado até este dia')
  })

  it('PageUp e PageDown saltam 7 dias', () => {
    const group = renderChart()

    press(group, 'PageUp')
    expect(heading()).toBe('22/11, acumulado até este dia')
    for (let step = 0; step < 4; step += 1) {
      press(group, 'PageUp')
    }
    expect(heading()).toBe('01/11, acumulado até este dia')
    press(group, 'PageDown')
    expect(heading()).toBe('08/11, acumulado até este dia')
  })

  it('Esc volta ao último dia e anuncia', () => {
    const group = renderChart()

    press(group, 'Home')
    press(group, 'Escape')

    expect(heading()).toBe('29/11, acumulado até este dia')
    expect(announcement()).toBe('29 de novembro: receita R$ 9.200,00, gastos R$ 3.100,00, lucro R$ 6.100,00.')
  })

  it('teclas com Ctrl, Alt ou Meta ficam para o navegador', () => {
    const group = renderChart()

    expect(fireEvent.keyDown(group, { key: 'ArrowLeft', altKey: true })).toBe(true)
    press(group, 'ArrowLeft', { ctrlKey: true })

    expect(heading()).toBe('29/11, acumulado até este dia')
  })

  it('as setas não rolam a página (o evento é cancelado) e as outras teclas passam', () => {
    const group = renderChart()

    expect(fireEvent.keyDown(group, { key: 'ArrowLeft' })).toBe(false)
    expect(fireEvent.keyDown(group, { key: 'a' })).toBe(true)
  })

  it('o mouse escolhe o dia mais próximo na horizontal e, ao sair, volta ao último', () => {
    const group = renderChart()
    group.getBoundingClientRect = box(100)

    fireEvent.pointerMove(group, { clientX: 0, pointerType: 'mouse' })
    expect(heading()).toBe('01/11, acumulado até este dia')

    fireEvent.pointerMove(group, { clientX: 5000, pointerType: 'mouse' })
    expect(heading()).toBe('29/11, acumulado até este dia')

    fireEvent.pointerMove(group, { clientX: 100 + 98 + 265, pointerType: 'mouse' })
    expect(heading()).not.toBe('29/11, acumulado até este dia')
    expect(heading()).not.toBe('01/11, acumulado até este dia')

    fireEvent.pointerLeave(group, { pointerType: 'mouse' })
    expect(heading()).toBe('29/11, acumulado até este dia')
  })

  it('o toque fica no último dia tocado, mesmo ao tirar o dedo, até Esc', () => {
    const group = renderChart()
    group.getBoundingClientRect = box(0)

    fireEvent.pointerDown(group, { clientX: 0, pointerType: 'touch' })
    fireEvent.pointerLeave(group, { pointerType: 'touch' })

    expect(heading()).toBe('01/11, acumulado até este dia')
    press(group, 'Escape')
    expect(heading()).toBe('29/11, acumulado até este dia')
  })

  it('só o último ponto leva marcadores; com um dia ativo, os três pontos dele também', () => {
    const group = renderChart()

    expect(group.querySelectorAll('.series-marker')).toHaveLength(3)
    expect(group.querySelectorAll('circle.series-marker--revenue')).toHaveLength(1)
    expect(group.querySelectorAll('rect.series-marker--expense')).toHaveLength(1)
    expect(group.querySelectorAll('polygon.series-marker--profit')).toHaveLength(1)
    expect(group.querySelectorAll('line.chart-baseline')).toHaveLength(1)

    press(group, 'ArrowLeft')
    press(group, 'ArrowLeft')

    expect(group.querySelectorAll('.series-marker')).toHaveLength(6)
    expect(group.querySelectorAll('line.chart-baseline')).toHaveLength(2)
  })

  it('desenha só até o último dia com dado (sem previsão): três linhas e a área do lucro', () => {
    const group = renderChart()

    expect([...group.querySelectorAll('polyline')].map((line) => line.getAttribute('class'))).toEqual([
      'chart-line chart-line--expense',
      'chart-line chart-line--revenue',
      'chart-line chart-line--profit',
    ])
    expect(group.querySelectorAll('.cumulative-chart__wash')).toHaveLength(1)
    expect(group.querySelector('polyline').getAttribute('points').split(' ')).toHaveLength(29)
  })

  it('um único dia de dados: só os marcadores, sem linha para ligar', () => {
    const group = renderChart({
      throughDate: '2026-11-01',
      daily: monthDaily('2026-11', 1, { 1: [10000, 2000] }),
    })

    expect(group.querySelectorAll('polyline')).toHaveLength(0)
    expect(group.querySelectorAll('.cumulative-chart__wash')).toHaveLength(0)
    expect(group.querySelectorAll('.series-marker')).toHaveLength(3)
    expect(heading()).toBe('01/11, acumulado até este dia')
  })

  it('rótulos do eixo X de novembro, em tela larga: 1, 5, 10, 15, 20, 25 e 30', () => {
    renderChart()

    expect(axisTexts()).toEqual(['1', '5', '10', '15', '20', '25', '30'])
    expect(document.querySelector('.chart-axis__label[text-anchor="end"]').textContent).toBe('30')
  })

  it('o eixo Y tem "R$ " em tela larga', () => {
    renderChart()

    expect([...document.querySelectorAll('.chart-grid__label')].map((text) => text.textContent)).toEqual([
      'R$ 0',
      'R$ 2 mil',
      'R$ 4 mil',
      'R$ 6 mil',
      'R$ 8 mil',
      'R$ 10 mil',
    ])
  })

  it('o lucro negativo estende o eixo abaixo do zero, com "−R$"', () => {
    renderChart({ daily: monthDaily('2026-11', 29, { 2: [0, 100000], 3: [30000, 0] }) })

    const labels = [...document.querySelectorAll('.chart-grid__label')].map((text) => text.textContent)

    expect(labels.some((text) => text.startsWith('−R$'))).toBe(true)
    expect(labels).toContain('R$ 0')
  })

  it('mês sem lançamentos: "Nenhum lançamento neste mês." no lugar do desenho', () => {
    render(<CumulativeChart dashboard={dashboardData({ daily: monthDaily('2026-11', 29, {}) })} />)

    expect(screen.queryByRole('group', { name: /^Gráfico de linhas/ })).toBeNull()
    expect(screen.getByText('Nenhum lançamento neste mês.')).toBeTruthy()
    expect(screen.getByRole('heading', { level: 2, name: 'Receita, gastos e lucro, dia a dia' })).toBeTruthy()
  })

  it('só com lançamentos futuros, o vazio diz "até hoje"; sem eles, a frase de sempre', () => {
    const empty = dashboardData({ daily: monthDaily('2026-11', 29, {}) })
    const { unmount } = render(<CumulativeChart dashboard={empty} laterEntries />)

    expect(screen.getByText('Nenhum lançamento até hoje neste mês.')).toBeTruthy()
    expect(screen.queryByText('Nenhum lançamento neste mês.')).toBeNull()
    unmount()

    render(<CumulativeChart dashboard={empty} />)
    expect(screen.getByText('Nenhum lançamento neste mês.')).toBeTruthy()
  })

  it('com dado no dia a dia, "laterEntries" não muda o gráfico', () => {
    render(<CumulativeChart dashboard={dashboardData()} laterEntries />)

    expect(screen.getByRole('group', { name: /^Gráfico de linhas/ })).toBeTruthy()
    expect(screen.queryByText(/Nenhum lançamento/)).toBeNull()
  })

  it('tabela alternativa: um dia por linha, com o acumulado', () => {
    renderChart()

    const table = screen.getByRole('table', { hidden: true })
    const rows = within(table).getAllByRole('row')

    expect(rows).toHaveLength(30)
    expect(within(table).getAllByRole('columnheader').map((cell) => cell.textContent)).toEqual([
      'Dia',
      'Receita',
      'Gastos',
      'Lucro',
    ])
    expect(within(rows[10]).getByRole('rowheader').textContent).toBe('10/11')
    expect(within(rows[10]).getAllByRole('cell').map((cell) => plain(cell.textContent))).toEqual([
      'R$ 8.000,00',
      'R$ 2.000,00',
      'R$ 6.000,00',
    ])
  })
})

describe('gráfico 1 em tela estreita', () => {
  it('abaixo de 480 px: eixo sem "R$ ", rótulos 1, 10, 20 e o último dia, área de 200 px', () => {
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback) {
          this.callback = callback
        }

        observe() {
          this.callback([{ contentRect: { width: 320 } }])
        }

        disconnect() {}
      },
    )
    const group = renderChart()

    expect(group.querySelector('svg').getAttribute('width')).toBe('320')
    expect(group.querySelector('svg').getAttribute('height')).toBe(String(12 + 200 + 28))
    expect(axisTexts()).toEqual(['1', '10', '20', '30'])
    expect([...document.querySelectorAll('.chart-grid__label')].every((text) => !text.textContent.includes('R$'))).toBe(true)
  })
})
