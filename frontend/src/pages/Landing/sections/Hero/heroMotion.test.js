import { describe, expect, it, vi } from 'vitest'
import {
  bufferSize,
  canAnimateFigure,
  createFrameHealth,
  createFrameLoop,
  createMotionClock,
  lightLevelFromOpacities,
  MOTION,
} from './heroMotion.js'

describe('bufferSize', () => {
  it('multiplica o tamanho CSS pela densidade de pixels', () => {
    expect(bufferSize({ cssWidth: 400, cssHeight: 400, pixelRatio: 2, sourceWidth: 1024 })).toEqual({
      width: 800,
      height: 800,
    })
  })

  it('não passa da resolução da imagem carregada e mantém a proporção', () => {
    expect(bufferSize({ cssWidth: 828, cssHeight: 828, pixelRatio: 2, sourceWidth: 1024 })).toEqual({
      width: 1024,
      height: 1024,
    })
    expect(bufferSize({ cssWidth: 480, cssHeight: 240, pixelRatio: 3, sourceWidth: 640 })).toEqual({
      width: 640,
      height: 320,
    })
  })

  it('nunca devolve um buffer vazio', () => {
    expect(bufferSize({ cssWidth: 0, cssHeight: 0, pixelRatio: 1, sourceWidth: 1024 })).toEqual({
      width: 1,
      height: 1,
    })
  })
})

describe('createMotionClock', () => {
  it('desenha o primeiro quadro no tempo zero', () => {
    const clock = createMotionClock()

    expect(clock.tick(5000)).toEqual({ draw: true, time: 0 })
  })

  it('limita os quadros a cerca de 30 por segundo', () => {
    const clock = createMotionClock()
    clock.tick(0)

    expect(clock.tick(16.7).draw).toBe(false)
    expect(clock.tick(33.4)).toEqual({ draw: true, time: 0.0334 })
    expect(clock.tick(50.1).draw).toBe(false)
    expect(clock.tick(66.8).draw).toBe(true)
  })

  it('limita o avanço entre quadros para o tempo não pular', () => {
    const clock = createMotionClock({ maxDelta: 100 })
    clock.tick(0)

    expect(clock.tick(60000).time).toBeCloseTo(0.1)
  })

  it('não avança o tempo enquanto está suspenso e retoma do mesmo instante', () => {
    const clock = createMotionClock()
    clock.tick(0)
    clock.tick(33.4)
    clock.suspend()

    expect(clock.tick(90000)).toEqual({ draw: true, time: 0.0334 })
    expect(clock.tick(90033.4).time).toBeCloseTo(0.0668)
  })
})

describe('createFrameLoop', () => {
  function setup(onFrame = vi.fn()) {
    const frames = []
    const timers = []
    const cancelFrame = vi.fn()
    const clearTimer = vi.fn()
    const loop = createFrameLoop({
      onFrame,
      requestFrame: (callback) => frames.push(callback),
      cancelFrame,
      setTimer: (callback, ms) => timers.push({ callback, ms }),
      clearTimer,
    })

    return { loop, frames, timers, onFrame, cancelFrame, clearTimer }
  }

  it('desenha o primeiro quadro e dorme num timer até perto do próximo', () => {
    const { loop, frames, timers, onFrame } = setup()
    loop.start()
    loop.start()

    expect(frames).toHaveLength(1)
    frames.shift()(1000)

    expect(onFrame).toHaveBeenCalledWith(0)
    // Não pede outro quadro à tela a cada atualização do monitor: espera no timer.
    expect(frames).toHaveLength(0)
    expect(timers).toHaveLength(1)
    expect(timers[0].ms).toBeGreaterThan(1000 / 60)
    expect(timers[0].ms).toBeLessThan(1000 / 30)
  })

  it('ao acordar, descarta o quadro adiantado e desenha quando chega a hora', () => {
    const { loop, frames, timers, onFrame } = setup()
    loop.start()
    frames.shift()(1000)
    timers.shift().callback()

    frames.shift()(1024)
    expect(onFrame).toHaveBeenCalledTimes(1)
    expect(frames).toHaveLength(1)

    frames.shift()(1033.4)
    expect(onFrame).toHaveBeenCalledTimes(2)
    expect(onFrame).toHaveBeenLastCalledWith(expect.closeTo(0.0334, 5))
  })

  it('para de pedir quadros ao parar e retoma do mesmo instante', () => {
    const { loop, frames, timers, onFrame, clearTimer } = setup()
    loop.start()
    frames.shift()(0)
    timers.shift().callback()
    frames.shift()(33.4)

    loop.stop()
    expect(clearTimer).toHaveBeenCalled()

    loop.start()
    frames.shift()(90000)
    expect(onFrame).toHaveBeenLastCalledWith(expect.closeTo(0.0334, 5))
  })

  it('um erro no quadro não para o laço', () => {
    const onFrame = vi.fn(() => {
      throw new Error('falha de teste')
    })
    const { loop, frames, timers } = setup(onFrame)
    loop.start()

    expect(() => frames.shift()(0)).toThrow('falha de teste')
    expect(timers).toHaveLength(1)

    timers.shift().callback()
    expect(() => frames.shift()(33.4)).toThrow()
    expect(onFrame).toHaveBeenCalledTimes(2)
  })

  it('parar dentro do quadro não deixa nada agendado', () => {
    let loop
    const { loop: created, frames, timers, clearTimer } = setup(() => loop.stop())
    loop = created
    loop.start()

    frames.shift()(0)

    expect(clearTimer).toHaveBeenCalledWith(timers.length)
    expect(frames).toHaveLength(0)
  })

  it('cancela o quadro pedido ao parar antes de desenhar', () => {
    const { loop, frames, cancelFrame, onFrame } = setup()
    loop.start()
    loop.stop()

    expect(cancelFrame).toHaveBeenCalledWith(frames.length)
    expect(onFrame).not.toHaveBeenCalled()
  })
})

describe('canAnimateFigure', () => {
  it('anima quando o navegador não informa nada (Safari, Firefox)', () => {
    expect(canAnimateFigure({})).toBe(true)
    expect(canAnimateFigure(undefined)).toBe(true)
  })

  // O Brave sorteia memória e núcleos: eles não podem desligar a figura.
  it('ignora memória e núcleos informados', () => {
    expect(canAnimateFigure({ deviceMemory: 2, hardwareConcurrency: 2 })).toBe(true)
  })

  it('não anima com economia de dados', () => {
    expect(canAnimateFigure({ connection: { saveData: true } })).toBe(false)
  })
})

describe('createFrameHealth', () => {
  const feed = (health, interval, count, start = 0) => {
    let ok = true
    for (let i = 0; i <= count; i += 1) ok = health.record(start + i * interval)
    return ok
  }

  it('aceita o ritmo normal de ~30 quadros por segundo', () => {
    expect(feed(createFrameHealth(), 33.4, 60)).toBe(true)
  })

  it('acusa ritmo baixo só com a amostra cheia', () => {
    const health = createFrameHealth({ samples: 30 })

    expect(feed(health, 80, 20)).toBe(true)
    expect(feed(health, 80, 15, 20 * 80)).toBe(false)
  })

  it('ignora travadas isoladas', () => {
    const health = createFrameHealth({ samples: 30 })
    let now = 0
    let ok = true
    for (let i = 0; i < 60; i += 1) {
      now += i % 10 === 0 ? 400 : 33.4
      ok = health.record(now)
    }

    expect(ok).toBe(true)
  })

  it('recomeça do zero depois de reset (a pausa não conta)', () => {
    const health = createFrameHealth({ samples: 30 })
    feed(health, 80, 40)
    health.reset()

    expect(health.record(1_000_000)).toBe(true)
    expect(feed(health, 33.4, 40, 1_000_100)).toBe(true)
  })
})

// A luz sobre a figura acompanha a opacidade das camadas de raios, que varia
// entre 0,55 e 1 (RAY_LAYERS, em heroRays.js).
describe('lightLevelFromOpacities', () => {
  it('vai de 0, com os raios no mínimo, a 1, com os raios no máximo', () => {
    expect(lightLevelFromOpacities([0.55, 0.55])).toBe(0)
    expect(lightLevelFromOpacities([1, 1])).toBe(1)
  })

  it('usa a média das camadas', () => {
    expect(lightLevelFromOpacities([1, 0.55])).toBeCloseTo(0.5)
    expect(lightLevelFromOpacities([0.775])).toBeCloseTo(0.5)
  })

  it('limita valores fora da faixa dos keyframes', () => {
    expect(lightLevelFromOpacities([0, 0])).toBe(0)
    expect(lightLevelFromOpacities([1.5])).toBe(1)
  })

  it('devolve null quando não há opacidade válida para ler', () => {
    expect(lightLevelFromOpacities([])).toBeNull()
    expect(lightLevelFromOpacities([Number.NaN])).toBeNull()
  })
})

describe('MOTION', () => {
  it('mantém a amplitude do cabelo entre 6 e 10 px na escala de 1024', () => {
    const pixels = MOTION.hairAmplitude * 1024

    expect(pixels).toBeGreaterThanOrEqual(6)
    expect(pixels).toBeLessThanOrEqual(10)
  })

  it('mantém a respiração e o realce dentro dos limites combinados', () => {
    expect(MOTION.breathScale).toBeGreaterThan(0)
    expect(MOTION.breathScale).toBeLessThanOrEqual(0.008)
    // Teto baixado de 0,08 para 0,06 em 2026-11-17 e para 0,04 em 2026-11-18: a luz não deve
    // ofuscar a figura.
    expect(MOTION.lightBoost).toBeLessThanOrEqual(0.04)
    expect(MOTION.mainPeriod).toBeGreaterThanOrEqual(6)
    expect(MOTION.mainPeriod).toBeLessThanOrEqual(8)
  })
})
