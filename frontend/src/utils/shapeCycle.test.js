import { describe, expect, it } from 'vitest'
import {
  CYCLE,
  createCycle,
  easeExpoIn,
  easeExpoOut,
  easeSineInOut,
  shapeTransform,
  staggerDelays,
} from './shapeCycle.js'

const noShuffle = () => 0.999

describe('curvas', () => {
  it('começam em 0 e terminam em 1', () => {
    for (const ease of [easeExpoOut, easeExpoIn, easeSineInOut]) {
      expect(ease(0)).toBeCloseTo(0, 3)
      expect(ease(1)).toBe(1)
    }
  })

  it('expo.out sobe rápido e expo.in sobe devagar no começo', () => {
    expect(easeExpoOut(0.25)).toBeGreaterThan(0.8)
    expect(easeExpoIn(0.25)).toBeLessThan(0.01)
  })

  it('sine.inOut passa por 0,5 no meio', () => {
    expect(easeSineInOut(0.5)).toBeCloseTo(0.5, 10)
  })
})

describe('staggerDelays', () => {
  it('de dentro para fora: o centro sai primeiro e as pontas por último', () => {
    const delays = staggerDelays(5, 0.2, 'center')

    expect(delays[2]).toBe(0)
    expect(delays[0]).toBeCloseTo(0.2, 10)
    expect(delays[4]).toBeCloseTo(0.2, 10)
    expect(delays[1]).toBeCloseTo(0.1, 10)
  })

  it('das bordas para dentro: as pontas saem primeiro e o centro por último', () => {
    const delays = staggerDelays(5, 0.3, 'edges')

    expect(delays[0]).toBe(0)
    expect(delays[4]).toBe(0)
    expect(delays[2]).toBeCloseTo(0.3, 10)
  })

  it('aleatório: usa todo o intervalo, sem passar do total', () => {
    const delays = staggerDelays(6, 0.4, 'random', Math.random)
    const sorted = [...delays].sort((a, b) => a - b)

    expect(sorted[0]).toBe(0)
    expect(sorted[5]).toBeCloseTo(0.4, 10)
    expect(delays).toHaveLength(6)
  })

  it('com um só item não divide por zero', () => {
    expect(staggerDelays(1, 0.4, 'center')).toEqual([0])
    expect(staggerDelays(1, 0.4, 'edges')).toEqual([0])
    expect(staggerDelays(1, 0.4, 'random', noShuffle)).toEqual([0])
  })
})

describe('createCycle', () => {
  it('soma entrada, respiro, saída e pausa', () => {
    const cycle = createCycle(6, noShuffle)

    expect(cycle.pauseStart).toBeCloseTo(0.8 + 0.4 + 3 + 0.2 + 0.6 + 0.3, 10)
    expect(cycle.duration).toBeCloseTo(cycle.pauseStart + CYCLE.pause, 10)
    expect(CYCLE.pause).toBe(1)
  })

  it('começa com tudo recortado a zero', () => {
    const cycle = createCycle(9, Math.random)

    expect(cycle.scalesAt(0)).toEqual(Array(9).fill(0))
  })

  it('cada forma chega a 1 no fim da entrada', () => {
    const cycle = createCycle(9, Math.random)

    for (const scale of cycle.scalesAt(0.8 + 0.4)) {
      expect(scale).toBeCloseTo(1, 5)
    }
  })

  it('o respiro passa de 1 mas nunca de 1,05', () => {
    const cycle = createCycle(7, Math.random)
    let max = 0

    for (let t = 1.2; t < 4.4; t += 0.02) {
      for (const scale of cycle.scalesAt(t)) {
        expect(scale).toBeGreaterThanOrEqual(1)
        max = Math.max(max, scale)
      }
    }

    expect(max).toBeGreaterThan(1.04)
    expect(max).toBeLessThanOrEqual(1.05 + 1e-9)
  })

  it('a saída zera todas as formas e a pausa as mantém em zero', () => {
    const cycle = createCycle(6, Math.random)

    expect(cycle.scalesAt(cycle.pauseStart)).toEqual(Array(6).fill(0))
    expect(cycle.scalesAt(cycle.duration - 0.01)).toEqual(Array(6).fill(0))
  })

  it('na saída, as pontas começam a encolher antes do centro', () => {
    const cycle = createCycle(5, Math.random)
    const breathEnd = 0.8 + 0.4 + 3 + 0.2
    const scales = cycle.scalesAt(breathEnd + 0.3)

    expect(scales[0]).toBeLessThan(scales[2])
  })
})

describe('createCycle: ritmo do respiro', () => {
  const cycle = createCycle(6, () => 0.5)
  const step = 1 / 30

  it('no respiro, a escala anda em degraus de 1/30 s', () => {
    const start = cycle.introEnd + 10 * step

    expect(cycle.scalesAt(start + 0.002)).toEqual(cycle.scalesAt(start + 0.03))
    expect(cycle.scalesAt(start + step + 0.002)).not.toEqual(cycle.scalesAt(start + 0.002))
  })

  it('a entrada e a saída continuam a cada quadro', () => {
    expect(cycle.scalesAt(0.6)).not.toEqual(cycle.scalesAt(0.605))

    const outro = cycle.breathEnd + 0.4
    expect(cycle.scalesAt(outro)).not.toEqual(cycle.scalesAt(outro + 0.005))
  })
})

describe('shapeTransform', () => {
  it('escala a partir do centro da forma', () => {
    expect(shapeTransform(120, 160, 0.5)).toBe('translate(120 160) scale(0.5) translate(-120 -160)')
  })

  it('limita o número de casas decimais', () => {
    expect(shapeTransform(1, 2, 1 / 3)).toBe('translate(1 2) scale(0.3333) translate(-1 -2)')
  })
})
