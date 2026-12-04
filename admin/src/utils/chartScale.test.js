import { describe, expect, it } from 'vitest'
import {
  accumulateDaily,
  axisLabel,
  buildAxis,
  dayAxisLabels,
  daysInMonth,
  scaleY,
} from './chartScale.js'

const reais = (...values) => values.map((value) => value * 100)

describe('buildAxis (escala do eixo Y, 14.6)', () => {
  it('0 a R$ 9.200 com 5 intervalos: passo de R$ 2.000, marcas de 0 a R$ 10.000', () => {
    const axis = buildAxis(reais(0, 9200), 5)

    expect(axis.step).toBe(200000)
    expect(axis.ticks).toEqual(reais(0, 2000, 4000, 6000, 8000, 10000))
    expect(axis.min).toBe(0)
    expect(axis.max).toBe(1000000)
  })

  it('−R$ 500 a R$ 3.000: passo de R$ 1.000, marcas de −R$ 1.000 a R$ 3.000', () => {
    const axis = buildAxis(reais(-500, 3000), 4)

    expect(axis.step).toBe(100000)
    expect(axis.ticks).toEqual(reais(-1000, 0, 1000, 2000, 3000))
  })

  it('0 a R$ 32: passo de R$ 10, marcas de 0 a R$ 40', () => {
    const axis = buildAxis(reais(0, 32), 4)

    expect(axis.step).toBe(1000)
    expect(axis.ticks).toEqual(reais(0, 10, 20, 30, 40))
  })

  it('0 a R$ 1.234.567 com 5 intervalos: passo de R$ 250 mil', () => {
    const axis = buildAxis(reais(0, 1234567), 5)

    expect(axis.step).toBe(25000000)
    expect(axis.ticks).toEqual(reais(0, 250000, 500000, 750000, 1000000, 1250000))
  })

  it('o domínio sempre inclui o zero, mesmo com todos os valores positivos ou negativos', () => {
    expect(buildAxis(reais(5000, 9000), 4).min).toBe(0)
    expect(buildAxis(reais(-9000, -5000), 4).max).toBe(0)
  })

  it('o passo mínimo é R$ 1', () => {
    expect(buildAxis([30, 50], 4).step).toBe(100)
  })

  it('sem valores (tudo zero) ainda devolve um eixo com altura, para a escala não dividir por zero', () => {
    const axis = buildAxis([0, 0], 4)

    expect(axis.max).toBeGreaterThan(axis.min)
    expect(axis.ticks[0]).toBe(0)
  })
})

describe('scaleY', () => {
  const axis = buildAxis(reais(0, 9200), 5)

  it('o valor máximo do eixo fica no topo e o mínimo na base da área', () => {
    const y = scaleY(axis, 12, 200)

    expect(y(axis.max)).toBe(12)
    expect(y(axis.min)).toBe(212)
    expect(y(500000)).toBe(112)
  })
})

describe('axisLabel (rótulos do eixo Y)', () => {
  it.each([
    [0, 'R$ 0'],
    [50000, 'R$ 500'],
    [100000, 'R$ 1 mil'],
    [250000, 'R$ 2,5 mil'],
    [1250000, 'R$ 12,5 mil'],
    [25000000, 'R$ 250 mil'],
    [-100000, '−R$ 1 mil'],
    [-50000, '−R$ 500'],
    [150000000, 'R$ 1,5 mi'],
    [125000000, 'R$ 1,25 mi'],
    [125000, 'R$ 1,25 mil'],
  ])('%i centavos viram "%s"', (cents, text) => {
    expect(axisLabel(cents, { prefix: true })).toBe(text)
  })

  it('sem o prefixo "R$ ", usado abaixo de 480 px', () => {
    expect(axisLabel(250000, { prefix: false })).toBe('2,5 mil')
    expect(axisLabel(-100000, { prefix: false })).toBe('−1 mil')
    expect(axisLabel(0, { prefix: false })).toBe('0')
  })
})

describe('accumulateDaily', () => {
  it('soma receita e gastos dia a dia e calcula o lucro', () => {
    const daily = [
      { date: '2026-11-01', revenueCents: 1000, expenseCents: 400 },
      { date: '2026-11-02', revenueCents: 0, expenseCents: 900 },
      { date: '2026-11-03', revenueCents: 500, expenseCents: 0 },
    ]

    expect(accumulateDaily(daily)).toEqual([
      { date: '2026-11-01', revenueCents: 1000, expenseCents: 400, profitCents: 600 },
      { date: '2026-11-02', revenueCents: 1000, expenseCents: 1300, profitCents: -300 },
      { date: '2026-11-03', revenueCents: 1500, expenseCents: 1300, profitCents: 200 },
    ])
  })

  it('lista vazia devolve lista vazia', () => {
    expect(accumulateDaily([])).toEqual([])
  })
})

describe('daysInMonth', () => {
  it.each([
    ['2026-11', 30],
    ['2026-12', 31],
    ['2026-02', 28],
    ['2028-02', 29],
  ])('%s tem %i dias', (month, days) => {
    expect(daysInMonth(month)).toBe(days)
  })
})

describe('dayAxisLabels (eixo X do acumulado)', () => {
  it('a partir de 480 px: 1, 5, 10, 15, 20, 25 e o último dia', () => {
    expect(dayAxisLabels(30, false)).toEqual([1, 5, 10, 15, 20, 25, 30])
    expect(dayAxisLabels(31, false)).toEqual([1, 5, 10, 15, 20, 25, 31])
  })

  it('o último dia some se ficar a menos de 3 dias do 25', () => {
    expect(dayAxisLabels(28, false)).toEqual([1, 5, 10, 15, 20, 25, 28])
    expect(dayAxisLabels(27, false)).toEqual([1, 5, 10, 15, 20, 25])
  })

  it('abaixo de 480 px: 1, 10, 20 e o último dia', () => {
    expect(dayAxisLabels(30, true)).toEqual([1, 10, 20, 30])
    expect(dayAxisLabels(28, true)).toEqual([1, 10, 20, 28])
  })
})
