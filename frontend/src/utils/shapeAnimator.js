import { createCycle } from './shapeCycle.js'

// Um quadro nunca avança mais que isto: evita saltos quando a aba volta ao primeiro plano.
const MAX_FRAME_SECONDS = 0.1

/**
 * Animador com requestAnimationFrame para o ciclo das formas (ver shapeCycle.js).
 *
 * - `apply(scales)` recebe a escala de cada forma a cada quadro.
 * - `onPause()` é chamado uma vez por ciclo, quando a pausa começa (tudo recortado).
 * - O tempo só corre enquanto está rodando: `stop()` congela, `start()` continua.
 * - Com `setLoop(false)` o animador toca só a entrada, segura a imagem inteira e
 *   deixa de pedir quadros até o próximo `restart`.
 * - Relógio e agendamento de quadros são injetáveis, para os testes.
 */
export function createShapeAnimator({
  apply,
  onPause,
  now = () => performance.now(),
  requestFrame = (callback) => requestAnimationFrame(callback),
  cancelFrame = (id) => cancelAnimationFrame(id),
  random = Math.random,
}) {
  let count = 0
  let cycle = createCycle(0, random)
  let elapsed = 0
  let lastTime = 0
  let frameId = null
  let pauseNotified = false
  let running = false
  let loop = true

  function refresh() {
    // Sem laço, nunca passa do fim da entrada: a imagem fica inteira, sem respirar.
    apply(cycle.scalesAt(loop ? elapsed : Math.min(elapsed, cycle.introEnd)))
  }

  function schedule() {
    if (running && frameId === null) {
      lastTime = now()
      frameId = requestFrame(tick)
    }
  }

  function tick(time) {
    frameId = null
    elapsed += Math.min(Math.max((time - lastTime) / 1000, 0), MAX_FRAME_SECONDS)
    lastTime = time

    if (!loop && elapsed >= cycle.introEnd) {
      // Entrada concluída: imagem inteira e parada, sem novos quadros.
      elapsed = cycle.introEnd
      refresh()

      return
    }

    if (elapsed >= cycle.duration) {
      elapsed -= cycle.duration
      cycle = createCycle(count, random)
      pauseNotified = false
    }

    if (loop && !pauseNotified && elapsed >= cycle.pauseStart) {
      pauseNotified = true
      onPause?.()
    }

    refresh()
    frameId = requestFrame(tick)
  }

  return {
    /** Recomeça o ciclo do zero, com `nextCount` formas. */
    restart(nextCount) {
      count = nextCount
      cycle = createCycle(count, random)
      elapsed = 0
      pauseNotified = false
      refresh()
      schedule()
    },

    /** Troca a quantidade de formas sem mexer no tempo (usado durante a pausa). */
    setCount(nextCount) {
      if (nextCount === count) {
        return
      }

      count = nextCount
      cycle = createCycle(count, random)
      refresh()
    },

    /**
     * Liga ou desliga o laço completo (entrada, respiro, saída e pausa).
     * Desligado, a imagem fica inteira: no respiro ela já está inteira; na
     * saída ou na pausa, a entrada recomeça do zero.
     */
    setLoop(nextLoop) {
      if (nextLoop === loop) {
        return
      }

      loop = nextLoop

      if (!loop && elapsed >= cycle.breathEnd) {
        elapsed = 0
        cycle = createCycle(count, random)
        pauseNotified = false
      }

      refresh()
      schedule()
    },

    /** Reaplica as escalas do instante atual (após o React trocar os elementos). */
    refresh,

    start() {
      running = true
      schedule()
    },

    stop() {
      running = false

      if (frameId !== null) {
        cancelFrame(frameId)
        frameId = null
      }
    },
  }
}
