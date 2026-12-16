import { describe, expect, it } from 'vitest'
import {
  OVERSHOOT_PX,
  SWEEP_DURATION_MS,
  dominantSide,
  followStep,
  glideStep,
  layoutOffsets,
  pointerVelocity,
  recentSamples,
  settleAction,
  springStep,
  sweepPosition,
} from './motion.js'

describe('followStep', () => {
  it('aproxima a posição do alvo sem ultrapassá-lo', () => {
    const next = followStep(40, 60, 1 / 60)

    expect(next).toBeGreaterThan(40)
    expect(next).toBeLessThan(60)
  })

  it('quase alcança o alvo em poucos quadros', () => {
    let position = 40

    for (let i = 0; i < 12; i += 1) {
      position = followStep(position, 60, 1 / 60)
    }

    expect(60 - position).toBeLessThan(0.1)
  })
})

describe('glideStep', () => {
  it('avança no sentido da velocidade e a reduz', () => {
    const next = glideStep({ position: 50, velocity: 200 }, 1 / 60)

    expect(next.position).toBeGreaterThan(50)
    expect(next.velocity).toBeLessThan(200)
    expect(next.stopped).toBe(false)
  })

  it('para sozinha em até 300 ms, mesmo na velocidade máxima', () => {
    let current = { position: 50, velocity: 400 }
    let frames = 0
    let stopped = false

    while (!stopped && frames < 60) {
      current = glideStep(current, 1 / 60)
      stopped = current.stopped
      frames += 1
    }

    expect(stopped).toBe(true)
    expect((frames / 60) * 1000).toBeLessThanOrEqual(300)
  })
})

describe('springStep', () => {
  it('fica a menos de 2% do destino em ~350 ms e assenta logo depois', () => {
    let current = { position: 50, velocity: 0, settled: false }
    let elapsed = 0
    let at350 = null

    while (!current.settled && elapsed < 2000) {
      current = springStep(current, 100, 1 / 60)
      elapsed += 1000 / 60

      if (at350 === null && elapsed >= 350) {
        at350 = current.position
      }
    }

    expect(100 - at350).toBeLessThan(1)
    expect(current).toEqual({ position: 100, velocity: 0, settled: true })
    expect(elapsed).toBeLessThanOrEqual(700)
  })

  it('assenta exatamente no destino, sem sobra de velocidade', () => {
    let current = { position: 0, velocity: 0, settled: false }

    for (let i = 0; i < 120; i += 1) {
      current = springStep(current, 30, 1 / 60)
    }

    expect(current).toEqual({ position: 30, velocity: 0, settled: true })
  })
})

describe('settleAction', () => {
  it('encaixa na borda quando solta a menos de 6% dela', () => {
    expect(settleAction(4, 0)).toMatchObject({ type: 'spring', goal: 0 })
    expect(settleAction(96, 0)).toMatchObject({ type: 'spring', goal: 100 })
  })

  it('volta à borda quando solta além dela', () => {
    expect(settleAction(-8, 0)).toMatchObject({ type: 'spring', goal: 0 })
    expect(settleAction(110, 0)).toMatchObject({ type: 'spring', goal: 100 })
  })

  it('encaixa quando a inércia levaria o divisor para a zona de encaixe', () => {
    expect(settleAction(88, 200)).toMatchObject({ type: 'spring', goal: 100 })
  })

  it('não há ímã no centro: soltar perto de 50% mantém o divisor onde está', () => {
    expect(settleAction(48, 0)).toEqual({ type: 'idle' })
    expect(settleAction(52, 5)).toEqual({ type: 'idle' })
  })

  it('usa inércia curta quando solta com velocidade', () => {
    expect(settleAction(50, 150)).toEqual({ type: 'glide', velocity: 150 })
  })

  it('limita a velocidade da inércia', () => {
    expect(settleAction(50, 5000)).toEqual({ type: 'glide', velocity: 400 })
  })
})

describe('sweepPosition', () => {
  it('começa e termina no centro', () => {
    expect(sweepPosition(0)).toBeCloseTo(50, 5)
    expect(sweepPosition(1)).toBeCloseTo(50, 5)
  })

  it('passa por 76% e por 24% no caminho', () => {
    const values = Array.from({ length: 401 }, (_, i) => sweepPosition(i / 400))

    expect(Math.max(...values)).toBeCloseTo(76, 1)
    expect(Math.min(...values)).toBeCloseTo(24, 1)
  })

  it('vai primeiro para o lado do antes (76%) e depois para o do depois (24%)', () => {
    const values = Array.from({ length: 401 }, (_, i) => sweepPosition(i / 400))

    expect(values.indexOf(Math.max(...values))).toBeLessThan(values.indexOf(Math.min(...values)))
  })

  it('dura 1,6 s', () => {
    expect(SWEEP_DURATION_MS).toBe(1600)
  })
})

describe('pointerVelocity', () => {
  it('calcula a velocidade em %/s a partir das amostras recentes', () => {
    const samples = [
      { time: 1000, percent: 40 },
      { time: 1050, percent: 50 },
    ]

    expect(pointerVelocity(samples, 1060)).toBe(200)
  })

  it('é zero quando o ponteiro já estava parado ao soltar', () => {
    const samples = [
      { time: 1000, percent: 40 },
      { time: 1050, percent: 50 },
    ]

    expect(pointerVelocity(samples, 1200)).toBe(0)
  })

  it('é zero com menos de duas amostras', () => {
    expect(pointerVelocity([{ time: 1000, percent: 40 }], 1010)).toBe(0)
  })
})

describe('recentSamples', () => {
  it('descarta as amostras com mais de 100 ms', () => {
    const samples = [
      { time: 800, percent: 10 },
      { time: 950, percent: 20 },
      { time: 1000, percent: 30 },
    ]

    expect(recentSamples(samples, 1040)).toEqual([
      { time: 950, percent: 20 },
      { time: 1000, percent: 30 },
    ])
  })
})

describe('dominantSide', () => {
  it('destaca o antes à direita do centro e o depois à esquerda', () => {
    expect(dominantSide(80)).toBe('before')
    expect(dominantSide(20)).toBe('after')
  })

  it('não destaca nenhum lado perto do centro', () => {
    expect(dominantSide(50)).toBe('even')
    expect(dominantSide(51)).toBe('even')
  })
})

describe('layoutOffsets', () => {
  it('no centro, a folha ocupa metade e a imagem recebe a contra-translação', () => {
    expect(layoutOffsets(50, 400, 1)).toEqual({ sheet: -200, image: 200, needle: 200 })
  })

  it('folha e imagem se anulam exatamente em qualquer posição e densidade de pixels', () => {
    for (const position of [0, 7.3, 33.333, 50, 76.4, 100]) {
      for (const pixelRatio of [1, 1.25, 1.5, 2, 3]) {
        const { sheet, image } = layoutOffsets(position, 357.6, pixelRatio)

        expect(sheet + image).toBe(0)
      }
    }
  })

  it('arredonda a borda ao pixel do dispositivo', () => {
    const { sheet } = layoutOffsets(33.3, 357.6, 2)

    expect((sheet + 357.6) * 2).toBeCloseTo(Math.round((sheet + 357.6) * 2), 6)
  })

  it('só a agulha passa da borda, até o limite do efeito elástico', () => {
    const past = layoutOffsets(140, 400, 1)
    const before = layoutOffsets(-40, 400, 1)

    expect(past.sheet).toBe(0)
    expect(past.needle).toBeGreaterThan(400)
    expect(past.needle).toBeLessThanOrEqual(400 + OVERSHOOT_PX)
    expect(before.sheet).toBe(-400)
    expect(before.needle).toBeLessThan(0)
    expect(before.needle).toBeGreaterThanOrEqual(-OVERSHOOT_PX)
  })

  it('não passa da borda enquanto a posição está entre 0 e 100', () => {
    expect(layoutOffsets(100, 400, 1).needle).toBe(400)
    expect(layoutOffsets(0, 400, 1).needle).toBe(0)
  })

  it('aguenta largura zero (moldura ainda sem layout)', () => {
    expect(layoutOffsets(50, 0, 1)).toEqual({ sheet: 0, image: 0, needle: 0 })
  })
})
