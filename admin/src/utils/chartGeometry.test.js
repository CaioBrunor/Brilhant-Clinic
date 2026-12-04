import { describe, expect, it } from 'vitest'
import { columnPath, groupGeometry, layoutFor, NARROW_WIDTH, round } from './chartGeometry.js'

describe('layoutFor', () => {
  const values = [0, 920000]

  it('abaixo de 480 px: área de 200 px, quatro intervalos e rótulos sem "R$ "', () => {
    const layout = layoutFor(values, 320)

    expect(layout.narrow).toBe(true)
    expect(layout.plotHeight).toBe(200)
    expect(layout.labels.every(({ text }) => !text.includes('R$'))).toBe(true)
    expect(layout.bottom).toBe(212)
  })

  it('de 480 px em diante: área de 240 px e rótulos com "R$ "', () => {
    const layout = layoutFor(values, NARROW_WIDTH)

    expect(layout.narrow).toBe(false)
    expect(layout.plotHeight).toBe(240)
    expect(layout.labels.every(({ text }) => text.startsWith('R$'))).toBe(true)
  })

  it('a calha do eixo cresce com o maior rótulo, e o gráfico termina 12 px antes da borda direita', () => {
    const small = layoutFor([0, 90], 640)
    const big = layoutFor([-1250000, 1250000], 640)

    expect(big.left).toBeGreaterThan(small.left)
    expect(small.right).toBe(628)
  })

  it('o zero e o valor máximo cabem dentro da área', () => {
    const layout = layoutFor([-50000, 300000], 640)

    expect(layout.y(layout.axis.max)).toBe(layout.top)
    expect(layout.y(layout.axis.min)).toBe(layout.bottom)
    expect(layout.y(0)).toBeGreaterThan(layout.top)
    expect(layout.y(0)).toBeLessThan(layout.bottom)
  })
})

describe('groupGeometry (colunas agrupadas)', () => {
  it('colunas de cerca de 7 px num grupo de 30 px', () => {
    const { columnWidth } = groupGeometry(30)

    expect(columnWidth).toBeGreaterThanOrEqual(6)
    expect(columnWidth).toBeLessThan(8)
  })

  it('nunca passa de 24 px, e o grupo fica centrado', () => {
    const { columnWidth, offset } = groupGeometry(200)

    expect(columnWidth).toBe(24)
    expect(offset).toBeCloseTo((200 - (24 * 3 + 4)) / 2)
  })

  it('nunca fica abaixo de 6 px', () => {
    expect(groupGeometry(10).columnWidth).toBe(6)
  })
})

describe('columnPath', () => {
  it('coluna para cima: base reta no zero e ponta arredondada em cima', () => {
    expect(columnPath(10, 12, 100, 40)).toBe('M10,100 L10,44 A4,4 0 0 1 14,40 L18,40 A4,4 0 0 1 22,44 L22,100 Z')
  })

  it('coluna para baixo (lucro negativo): a ponta arredondada fica embaixo', () => {
    expect(columnPath(10, 12, 100, 160)).toBe('M10,100 L10,156 A4,4 0 0 0 14,160 L18,160 A4,4 0 0 0 22,156 L22,100 Z')
  })

  it('altura mínima de 2 px, com o raio reduzido para caber', () => {
    expect(columnPath(0, 12, 100, 99.5)).toBe('M0,100 L0,100 A2,2 0 0 1 2,98 L10,98 A2,2 0 0 1 12,100 L12,100 Z')
  })
})

describe('round', () => {
  it('arredonda a uma casa', () => {
    expect(round(12.3456)).toBe(12.3)
  })
})
