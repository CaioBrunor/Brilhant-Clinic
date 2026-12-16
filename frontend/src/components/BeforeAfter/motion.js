// Física do divisor do comparador: funções puras, sem DOM. Posições em % (0 a 100) e
// velocidades em %/s. O controlador (beforeAfterController.js) chama estas funções a cada quadro.
import { MAX_POSITION, MIN_POSITION, clampPosition } from './position.js'

export const INITIAL_POSITION = 50
/** Distância em px antes de um toque virar arraste: deixa a rolagem vertical passar. */
export const DEAD_ZONE_PX = 6
/** Soltar a menos de 6% de uma borda encaixa o divisor nela. */
const SNAP_ZONE = 6
/** Quanto só a agulha passa da borda, em px, no efeito elástico. */
export const OVERSHOOT_PX = 14
export const SWEEP_DURATION_MS = 1600

const FOLLOW_TAU = 0.025 // s: atraso com que o divisor alcança o dedo
const GLIDE_TAU = 0.07 // s: a inércia dura ~3x isto, no máximo ~250 ms
const GLIDE_STOP_SPEED = 12 // %/s
const MAX_SPEED = 400 // %/s
const GLIDE_MIN_SPEED = 20 // %/s: abaixo disto soltar não gera inércia
const SPRING_FREQUENCY = 18 // rad/s: assenta em ~350 ms
const SPRING_DAMPING = 0.9
const SPRING_SETTLE_DISTANCE = 0.05 // %
const SPRING_SETTLE_SPEED = 0.5 // %/s
const SWEEP_AMPLITUDE = 26 // 50 -> 76 -> 24 -> 50
const VELOCITY_WINDOW_MS = 100
const VELOCITY_STALE_MS = 80
const VELOCITY_MIN_SPAN_MS = 16

/** O divisor persegue o alvo (a posição do ponteiro) com um pequeno atraso. */
export function followStep(position, target, dt) {
  return position + (target - position) * (1 - Math.exp(-dt / FOLLOW_TAU))
}

/** Inércia: a velocidade decai sozinha. */
export function glideStep({ position, velocity }, dt) {
  const nextVelocity = velocity * Math.exp(-dt / GLIDE_TAU)

  return {
    position: position + nextVelocity * dt,
    velocity: nextVelocity,
    stopped: Math.abs(nextVelocity) < GLIDE_STOP_SPEED,
  }
}

/** Mola quase crítica rumo a `goal`; passos pequenos mantêm a integração estável. */
export function springStep({ position, velocity }, goal, dt) {
  const steps = Math.max(1, Math.ceil(dt * 240))
  const h = dt / steps
  let nextPosition = position
  let nextVelocity = velocity

  for (let i = 0; i < steps; i += 1) {
    const acceleration =
      -SPRING_FREQUENCY * SPRING_FREQUENCY * (nextPosition - goal) -
      2 * SPRING_DAMPING * SPRING_FREQUENCY * nextVelocity

    nextVelocity += acceleration * h
    nextPosition += nextVelocity * h
  }

  const settled =
    Math.abs(nextPosition - goal) < SPRING_SETTLE_DISTANCE && Math.abs(nextVelocity) < SPRING_SETTLE_SPEED

  return settled
    ? { position: goal, velocity: 0, settled: true }
    : { position: nextPosition, velocity: nextVelocity, settled: false }
}

/**
 * O que acontece ao soltar: mola até a borda (fora dela ou perto dela), inércia curta
 * ou nada. Não há ímã no centro.
 */
export function settleAction(position, velocity) {
  const speed = Math.max(-MAX_SPEED, Math.min(MAX_SPEED, velocity))

  if (position < MIN_POSITION || position > MAX_POSITION) {
    return { type: 'spring', goal: position < MIN_POSITION ? MIN_POSITION : MAX_POSITION, velocity: speed }
  }

  const landing = position + speed * GLIDE_TAU

  if (landing < MIN_POSITION + SNAP_ZONE) {
    return { type: 'spring', goal: MIN_POSITION, velocity: speed }
  }

  if (landing > MAX_POSITION - SNAP_ZONE) {
    return { type: 'spring', goal: MAX_POSITION, velocity: speed }
  }

  if (Math.abs(speed) > GLIDE_MIN_SPEED) {
    return { type: 'glide', velocity: speed }
  }

  return { type: 'idle' }
}

/** Varredura única de entrada: 50 -> 76 -> 24 -> 50, desacelerando ao fim. `progress` vai de 0 a 1. */
export function sweepPosition(progress) {
  const eased = 1 - Math.pow(1 - progress, 1.35)

  return INITIAL_POSITION + SWEEP_AMPLITUDE * Math.sin(2 * Math.PI * eased)
}

/** Amostras do ponteiro dos últimos 100 ms: o resto não serve para a velocidade e não deve acumular. */
export function recentSamples(samples, now) {
  return samples.filter((sample) => now - sample.time <= VELOCITY_WINDOW_MS)
}

/** Velocidade (%/s) do ponteiro nas últimas amostras; 0 se ele já estava parado ao soltar. */
export function pointerVelocity(samples, now) {
  const recent = recentSamples(samples, now)

  if (recent.length < 2) {
    return 0
  }

  const first = recent[0]
  const last = recent[recent.length - 1]

  if (now - last.time > VELOCITY_STALE_MS || last.time - first.time < VELOCITY_MIN_SPAN_MS) {
    return 0
  }

  return ((last.percent - first.percent) / (last.time - first.time)) * 1000
}

/** Lado em destaque: "before" (mais antes à mostra), "after" ou "even" perto do centro. */
export function dominantSide(position) {
  const clamped = clampPosition(position)

  if (Math.abs(clamped - INITIAL_POSITION) < 1.5) {
    return 'even'
  }

  return clamped > INITIAL_POSITION ? 'before' : 'after'
}

/**
 * Deslocamentos em px, arredondados ao pixel do dispositivo.
 * - `sheet`: translação da folha do "antes", que mostra a parte esquerda até o divisor;
 * - `image`: contra-translação da imagem dentro da folha, para ela ficar parada;
 * - `needle`: posição da agulha, que passa até OVERSHOOT_PX da borda quando `position` sai de 0..100.
 * A soma `sheet + image` é exatamente zero, sem fresta de subpixel.
 */
export function layoutOffsets(position, width, pixelRatio) {
  const snap = (value) => Math.round(value * pixelRatio) / pixelRatio
  const clamped = clampPosition(position)
  const over = position < MIN_POSITION ? position : position > MAX_POSITION ? position - MAX_POSITION : 0
  const maxStretch = width > 0 ? (OVERSHOOT_PX / width) * 100 : 0
  const stretch = Math.sign(over) * maxStretch * Math.tanh(Math.abs(over) / 10)
  const edge = snap((clamped / 100) * width)

  return {
    sheet: edge - width,
    image: width - edge,
    needle: snap(((clamped + stretch) / 100) * width),
  }
}
