import { describe, expect, it } from 'vitest'
import { SHAPE_KINDS, SHAPES, shapeKindForIndex } from './shapes.js'

describe('formas do recorte', () => {
  it('têm a quantidade de peças de cada desenho', () => {
    expect(SHAPES.bento).toHaveLength(6)
    expect(SHAPES.grid).toHaveLength(9)
    expect(SHAPES.flutes).toHaveLength(7)
  })

  it('calculam o centro de cada peça', () => {
    expect(SHAPES.bento[0]).toMatchObject({ cx: 120, cy: 160 })
    expect(SHAPES.grid[0]).toMatchObject({ cx: 90, cy: 90 })
  })

  it('mantêm todas as peças dentro da área de 500 por 500', () => {
    for (const kind of SHAPE_KINDS) {
      for (const { x, y, width, height } of SHAPES[kind]) {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(x + width).toBeLessThanOrEqual(500)
        expect(y + height).toBeLessThanOrEqual(500)
      }
    }
  })

  it('alternam os desenhos de item em item', () => {
    expect(shapeKindForIndex(0)).toBe('bento')
    expect(shapeKindForIndex(1)).toBe('grid')
    expect(shapeKindForIndex(2)).toBe('flutes')
    expect(shapeKindForIndex(3)).toBe('bento')
    expect(shapeKindForIndex(8)).toBe('flutes')
  })
})
