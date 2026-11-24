import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { RAY_LAYERS, raysAt } from './heroRays.js'

const heroCss = readFileSync(new URL('./Hero.css', import.meta.url), 'utf8')

// O Hero.css repete o instante zero, para as camadas não saltarem no primeiro quadro.
describe('estado inicial no CSS', () => {
  it('é o instante zero de cada camada', () => {
    for (const [index, { from }] of RAY_LAYERS.entries()) {
      const name = String.fromCharCode('a'.charCodeAt(0) + index)
      const blocks = [...heroCss.matchAll(new RegExp(`\\.hero__rays-layer--${name} \\{([^}]*)\\}`, 'g'))]
      const initial = blocks.map(([, body]) => body).find((body) => body.includes('rotate('))

      expect(initial).toContain(`opacity: ${from.opacity};`)
      expect(initial).toContain(`transform: rotate(${from.rotate}deg);`)
    }
  })
})

describe('raysAt', () => {
  it('começa no instante zero de cada camada', () => {
    expect(raysAt(0)).toEqual(RAY_LAYERS.map(({ from }) => from))
  })

  it('chega ao outro extremo depois de um período e volta depois de dois', () => {
    const [a, b] = RAY_LAYERS
    const [atA] = raysAt(a.period)
    const [, atB] = raysAt(b.period)

    expect(atA.opacity).toBeCloseTo(a.to.opacity)
    expect(atA.rotate).toBeCloseTo(a.to.rotate)
    expect(atB.opacity).toBeCloseTo(b.to.opacity)
    expect(raysAt(2 * a.period)[0].rotate).toBeCloseTo(a.from.rotate)
  })

  it('passa pelo meio na metade do período, de forma simétrica', () => {
    const [a] = RAY_LAYERS
    const [half] = raysAt(a.period / 2)

    expect(half.rotate).toBeCloseTo((a.from.rotate + a.to.rotate) / 2)
    expect(raysAt(a.period * 0.3)[0].opacity).toBeCloseTo(raysAt(a.period * 1.7)[0].opacity)
  })

  it('anda devagar perto dos extremos e mais rápido no meio', () => {
    const [a] = RAY_LAYERS
    const step = 0.5
    const nearStart = Math.abs(raysAt(step)[0].rotate - raysAt(0)[0].rotate)
    const middle = Math.abs(raysAt(a.period / 2 + step)[0].rotate - raysAt(a.period / 2)[0].rotate)

    expect(nearStart).toBeLessThan(middle / 4)
  })

  it('mantém a opacidade entre 0,55 e 1 e a rotação em até 1,5 grau', () => {
    for (let time = 0; time < 80; time += 0.37) {
      for (const { opacity, rotate } of raysAt(time)) {
        expect(opacity).toBeGreaterThanOrEqual(0.55 - 1e-9)
        expect(opacity).toBeLessThanOrEqual(1 + 1e-9)
        expect(Math.abs(rotate)).toBeLessThanOrEqual(1.5 + 1e-9)
      }
    }
  })
})
