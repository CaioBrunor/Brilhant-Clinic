import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createShapeAnimator } from './shapeAnimator.js'

// Relógio e quadros controlados à mão: cada `advance` é um quadro de animação.
function createFakeFrames() {
  let time = 0
  let pending = null
  let nextId = 1

  return {
    now: () => time,
    requestFrame: (callback) => {
      pending = { id: nextId, callback }
      nextId += 1

      return pending.id
    },
    cancelFrame: (id) => {
      if (pending?.id === id) {
        pending = null
      }
    },
    advance(milliseconds) {
      time += milliseconds
      const frame = pending
      pending = null
      frame?.callback(time)
    },
    hasPendingFrame: () => pending !== null,
  }
}

let frames
let apply
let onPause

function createAnimator(count = 6) {
  const animator = createShapeAnimator({
    apply,
    onPause,
    now: frames.now,
    requestFrame: frames.requestFrame,
    cancelFrame: frames.cancelFrame,
    random: () => 0.5,
  })
  animator.restart(count)

  return animator
}

beforeEach(() => {
  frames = createFakeFrames()
  apply = vi.fn()
  onPause = vi.fn()
})

describe('createShapeAnimator', () => {
  it('ao reiniciar, recorta tudo a zero antes do primeiro quadro', () => {
    createAnimator(4)

    expect(apply).toHaveBeenLastCalledWith([0, 0, 0, 0])
  })

  it('só agenda quadros enquanto está rodando', () => {
    const animator = createAnimator()

    expect(frames.hasPendingFrame()).toBe(false)

    animator.start()
    expect(frames.hasPendingFrame()).toBe(true)

    animator.stop()
    expect(frames.hasPendingFrame()).toBe(false)
  })

  it('mostra as formas crescendo com o passar do tempo', () => {
    const animator = createAnimator()
    animator.start()

    frames.advance(100)
    frames.advance(100)
    frames.advance(100)
    frames.advance(100)
    frames.advance(100)
    frames.advance(100)
    frames.advance(100)
    frames.advance(100)

    const scales = apply.mock.lastCall[0]
    expect(Math.max(...scales)).toBeGreaterThan(0.5)
  })

  it('não conta o tempo em que ficou parado', () => {
    const animator = createAnimator()
    animator.start()
    frames.advance(100)
    animator.stop()

    frames.advance(60_000)
    animator.start()
    frames.advance(100)

    expect(onPause).not.toHaveBeenCalled()
  })

  it('avisa uma vez por ciclo, no início da pausa', () => {
    const animator = createAnimator()
    animator.start()

    // 5,3 s é o início da pausa; avança em quadros de 100 ms.
    for (let index = 0; index < 52; index += 1) {
      frames.advance(100)
    }
    expect(onPause).not.toHaveBeenCalled()

    frames.advance(100)
    frames.advance(100)
    expect(onPause).toHaveBeenCalledTimes(1)

    // Termina o ciclo (6,3 s) e entra no seguinte: avisa de novo só na próxima pausa.
    for (let index = 0; index < 20; index += 1) {
      frames.advance(100)
    }
    expect(onPause).toHaveBeenCalledTimes(1)
  })

  it('reiniciar volta ao zero e permite um novo aviso de pausa', () => {
    const animator = createAnimator()
    animator.start()
    for (let index = 0; index < 54; index += 1) {
      frames.advance(100)
    }
    expect(onPause).toHaveBeenCalledTimes(1)

    animator.restart(9)
    expect(apply).toHaveBeenLastCalledWith(Array(9).fill(0))

    for (let index = 0; index < 54; index += 1) {
      frames.advance(100)
    }
    expect(onPause).toHaveBeenCalledTimes(2)
  })

  it('trocar a quantidade de formas durante a pausa mantém o tempo', () => {
    const animator = createAnimator(6)
    animator.start()
    for (let index = 0; index < 54; index += 1) {
      frames.advance(100)
    }

    animator.setCount(9)

    expect(apply).toHaveBeenLastCalledWith(Array(9).fill(0))
    expect(onPause).toHaveBeenCalledTimes(1)
  })

  it('limita saltos de tempo, como os de uma aba que volta ao primeiro plano', () => {
    const animator = createAnimator()
    animator.start()

    frames.advance(30_000)

    expect(onPause).not.toHaveBeenCalled()
  })
  it('o relógio que anda para trás não gera tempo negativo', () => {
    const animator = createAnimator()
    animator.start()

    frames.advance(-50)
    for (let index = 0; index < 12; index += 1) {
      frames.advance(100)
    }

    for (const scale of apply.mock.lastCall[0]) {
      expect(scale).toBeGreaterThan(0.999)
    }
  })
})

describe('createShapeAnimator sem laço', () => {
  const runFrames = (count) => {
    for (let index = 0; index < count; index += 1) {
      frames.advance(100)
    }
  }

  it('toca só a entrada e segura a imagem inteira, parada', () => {
    const animator = createAnimator()
    animator.setLoop(false)
    animator.start()

    runFrames(5)
    expect(Math.min(...apply.mock.lastCall[0])).toBeLessThan(1)

    runFrames(10)
    expect(apply).toHaveBeenLastCalledWith(Array(6).fill(1))
    expect(frames.hasPendingFrame()).toBe(false)
    expect(onPause).not.toHaveBeenCalled()
  })

  it('reiniciar depois de parada toca a entrada de novo', () => {
    const animator = createAnimator()
    animator.setLoop(false)
    animator.start()
    runFrames(15)

    animator.restart(9)

    expect(apply).toHaveBeenLastCalledWith(Array(9).fill(0))
    expect(frames.hasPendingFrame()).toBe(true)
    runFrames(15)
    expect(apply).toHaveBeenLastCalledWith(Array(9).fill(1))
  })

  it('desligar o laço durante o respiro mostra a imagem inteira na hora', () => {
    const animator = createAnimator()
    animator.start()
    runFrames(30)

    animator.setLoop(false)

    expect(apply).toHaveBeenLastCalledWith(Array(6).fill(1))
  })

  it('desligar o laço durante a saída recomeça pela entrada', () => {
    const animator = createAnimator()
    animator.start()
    runFrames(46)

    animator.setLoop(false)
    expect(apply).toHaveBeenLastCalledWith(Array(6).fill(0))

    runFrames(15)
    expect(apply).toHaveBeenLastCalledWith(Array(6).fill(1))
  })
})
