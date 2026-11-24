/*
 * Matemática do ciclo de animação das formas do recorte (sem dependências).
 *
 * Cada forma escala a partir do próprio centro, em quatro fases:
 *   1. entrada: 0 -> 1, expo.out, atrasos aleatórios;
 *   2. respiro: 1 -> 1,05 -> 1, sine.inOut, atrasos do centro para fora;
 *   3. saída: 1 -> 0, expo.in, atrasos das bordas para dentro;
 *   4. pausa, com tudo recortado.
 * Tempos em segundos.
 */

export const CYCLE = {
  intro: { duration: 0.8, stagger: 0.4 },
  breath: { duration: 1.5, stagger: 0.2, peak: 1.05 },
  outro: { duration: 0.6, stagger: 0.3 },
  pause: 1,
}

/*
 * No respiro o tempo anda em degraus de 1/30 s. O movimento é lento (5% em 1,5 s, passo
 * de meio pixel a cada degrau), então segue liso, e a imagem só precisa ser redesenhada
 * 30 vezes por segundo: nos outros quadros a escala se repete e não é regravada.
 */
const BREATH_STEP = 1 / 30

// Normalizadas para ir exatamente de 0 a 1 (a curva pura de 2^x não chega a 0 nem a 1).
const EXPO_FLOOR = 2 ** -10

export function easeExpoOut(progress) {
  return (1 - 2 ** (-10 * progress)) / (1 - EXPO_FLOOR)
}

export function easeExpoIn(progress) {
  return (2 ** (10 * progress - 10) - EXPO_FLOOR) / (1 - EXPO_FLOOR)
}

export function easeSineInOut(progress) {
  return -(Math.cos(Math.PI * progress) - 1) / 2
}

/**
 * Atraso de cada item, em segundos, espalhados entre 0 e `amount`.
 * `from`: 'center' (o centro sai primeiro), 'edges' (as pontas saem primeiro)
 * ou 'random' (ordem sorteada por `random`).
 */
export function staggerDelays(count, amount, from, random = Math.random) {
  if (count <= 1) {
    return Array(count).fill(0)
  }

  if (from === 'random') {
    const ranks = Array.from({ length: count }, (_, index) => index)

    for (let index = count - 1; index > 0; index -= 1) {
      const swapWith = Math.floor(random() * (index + 1))
      ;[ranks[index], ranks[swapWith]] = [ranks[swapWith], ranks[index]]
    }

    return ranks.map((rank) => (rank / (count - 1)) * amount)
  }

  const middle = (count - 1) / 2

  return Array.from({ length: count }, (_, index) => {
    const distance = Math.abs(index - middle) / middle

    return (from === 'center' ? distance : 1 - distance) * amount
  })
}

/** Cria o ciclo de `count` formas. O sorteio da entrada muda a cada ciclo. */
export function createCycle(count, random = Math.random) {
  const { intro, breath, outro, pause } = CYCLE
  const introDelays = staggerDelays(count, intro.stagger, 'random', random)
  const breathDelays = staggerDelays(count, breath.stagger, 'center')
  const outroDelays = staggerDelays(count, outro.stagger, 'edges')

  const introEnd = intro.duration + intro.stagger
  const breathEnd = introEnd + breath.duration * 2 + breath.stagger
  const pauseStart = breathEnd + outro.duration + outro.stagger

  function scaleAt(index, time) {
    if (time < introEnd) {
      const local = time - introDelays[index]

      return local <= 0 ? 0 : easeExpoOut(local / intro.duration)
    }

    if (time < breathEnd) {
      const stepped = Math.floor((time - introEnd) / BREATH_STEP) * BREATH_STEP
      const local = stepped - breathDelays[index]
      const leg = Math.min(Math.max(local, 0), breath.duration * 2)
      const progress = leg <= breath.duration ? leg / breath.duration : 2 - leg / breath.duration

      return 1 + (breath.peak - 1) * easeSineInOut(progress)
    }

    if (time < pauseStart) {
      const local = time - breathEnd - outroDelays[index]

      return local <= 0 ? 1 : 1 - easeExpoIn(local / outro.duration)
    }

    return 0
  }

  return {
    introEnd,
    breathEnd,
    pauseStart,
    duration: pauseStart + pause,
    scalesAt: (time) => Array.from({ length: count }, (_, index) => scaleAt(index, time)),
  }
}

const round = (value) => Number(value.toFixed(4))

/** Valor do atributo SVG `transform` que escala uma forma a partir do centro (cx, cy). */
export function shapeTransform(cx, cy, scale) {
  return `translate(${cx} ${cy}) scale(${round(scale)}) translate(${-cx} ${-cy})`
}
