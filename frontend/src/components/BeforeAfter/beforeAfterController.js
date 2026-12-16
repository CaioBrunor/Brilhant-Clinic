// Controlador imperativo do comparador: posição, laço de animação, ponteiro, teclado e varredura.
//
// Por que fora do React: a posição muda a cada quadro e a cada movimento do ponteiro. Escrevê-la em
// estado do React re-renderizaria o componente (e as duas fotos) até 60 vezes por segundo. Aqui o
// laço escreve variáveis CSS direto no elemento, e a folha e a agulha se movem só por `translate`.
import {
  DEAD_ZONE_PX,
  INITIAL_POSITION,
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
import { clampPosition, MAX_POSITION, MIN_POSITION, pointerPercent, positionFromKey } from './position.js'

/** Porção da moldura que precisa estar visível para a varredura de entrada começar. */
const SWEEP_VISIBILITY = 0.6
/** Quadro longo (aba em segundo plano, por exemplo) não pode virar um salto grande. */
const MAX_FRAME_SECONDS = 1 / 30

/**
 * @param {object} options
 * @param {HTMLElement} options.root elemento que recebe as variáveis CSS e o atributo `data-side`
 * @param {HTMLElement} options.frame moldura da foto (define a largura da escala)
 * @param {HTMLInputElement} options.range slider nativo, lido por teclado e leitores de tela
 * @param {() => boolean} options.isReducedMotion preferência por menos movimento, lida a cada uso
 * @param {(before: number, after: number) => string} options.valueText texto do aria-valuetext
 */
export function createBeforeAfterController({ root, frame, range, isReducedMotion, valueText }) {
  const state = {
    mode: 'idle', // idle | drag | glide | spring | sweep
    position: INITIAL_POSITION,
    velocity: 0,
    target: INITIAL_POSITION,
    goal: INITIAL_POSITION,
    released: false,
    releaseVelocity: 0,
    sweepStart: 0,
  }
  let width = 0
  let side = ''
  let frameId = 0
  let lastTime = 0
  let drag = null
  let samples = []
  let hasSwept = false
  let sweepObserver = null
  let destroyed = false

  /* ---------- desenho: só variáveis CSS e um atributo, sem re-render ---------- */

  function render() {
    const offsets = layoutOffsets(state.position, width, window.devicePixelRatio || 1)

    root.style.setProperty('--before-after-sheet', `${offsets.sheet}px`)
    root.style.setProperty('--before-after-image', `${offsets.image}px`)
    root.style.setProperty('--before-after-needle', `${offsets.needle}px`)

    const nextSide = dominantSide(state.position)

    if (nextSide !== side) {
      side = nextSide
      root.dataset.side = nextSide
    }
  }

  // Leitores de tela só precisam do valor assentado, não de cada quadro.
  function commit() {
    const before = Math.round(clampPosition(state.position))

    range.value = String(before)
    range.setAttribute('aria-valuetext', valueText(before, MAX_POSITION - before))
  }

  function measure() {
    width = frame.getBoundingClientRect().width
    root.style.setProperty('--before-after-width', `${width}px`)
    render()
  }

  /* ---------- laço de animação ---------- */

  function startSpring(goal, velocity) {
    state.goal = goal
    state.velocity = Math.sign(velocity) === Math.sign(goal - state.position) ? velocity : 0
    state.mode = 'spring'
    requestFrame()
  }

  function settle() {
    const action = settleAction(state.target, state.releaseVelocity)

    state.released = false
    state.position = state.target

    if (action.type === 'spring') {
      startSpring(action.goal, action.velocity)
    } else if (action.type === 'glide') {
      state.velocity = action.velocity
      state.mode = 'glide'
    } else {
      state.mode = 'idle'
    }
  }

  function step(dt, time) {
    switch (state.mode) {
      case 'drag':
        state.position = followStep(state.position, state.target, dt)

        if (state.released && Math.abs(state.target - state.position) < 0.2) {
          settle()
        }
        break

      case 'glide': {
        const next = glideStep(state, dt)

        state.position = next.position
        state.velocity = next.velocity

        if (state.position < MIN_POSITION || state.position > MAX_POSITION) {
          startSpring(state.position < MIN_POSITION ? MIN_POSITION : MAX_POSITION, state.velocity)
        } else if (next.stopped) {
          state.mode = 'idle'
        }
        break
      }

      case 'spring': {
        const next = springStep(state, state.goal, dt)

        state.position = next.position
        state.velocity = next.velocity

        if (next.settled) {
          state.mode = 'idle'
        }
        break
      }

      case 'sweep': {
        const progress = Math.max(0, (time - state.sweepStart) / SWEEP_DURATION_MS)

        if (progress >= 1) {
          state.position = INITIAL_POSITION
          state.mode = 'idle'
        } else {
          state.position = sweepPosition(progress)
        }
        break
      }

      default:
        break
    }
  }

  function tick(time) {
    const dt = lastTime ? Math.min((time - lastTime) / 1000, MAX_FRAME_SECONDS) : 1 / 60

    lastTime = time
    step(dt, time)
    render()

    if (state.mode === 'idle') {
      frameId = 0
      commit()
      return
    }

    frameId = requestAnimationFrame(tick)
  }

  function requestFrame() {
    if (!frameId) {
      lastTime = 0
      frameId = requestAnimationFrame(tick)
    }
  }

  // Sem movimento: o divisor vai direto ao ponto, sem laço.
  function jumpTo(position) {
    state.mode = 'idle'
    state.released = false
    state.velocity = 0
    state.position = position
    state.target = position
    render()
    commit()
  }

  /* ---------- ponteiro ---------- */

  function percentAt(clientX) {
    return pointerPercent(clientX, drag.rect)
  }

  function beginDrag(event) {
    drag.active = true
    event.currentTarget.setPointerCapture(event.pointerId)
    // Depois de arrastar, as setas do teclado continuam do mesmo ponto.
    range.focus({ preventScroll: true })
    root.dataset.pressed = 'true'

    // Mouse: o divisor vai até o ponto clicado. Toque e caneta: agarram de onde estiver,
    // sem salto sob o dedo.
    const percent = percentAt(event.clientX)
    drag.offset = drag.type === 'mouse' ? 0 : state.position - percent
    state.target = percent + drag.offset
    state.released = false
    state.velocity = 0
    samples = [{ time: performance.now(), percent: state.target }]

    if (isReducedMotion()) {
      jumpTo(clampPosition(state.target))
      return
    }

    state.mode = 'drag'
    requestFrame()
  }

  function pointerDown(event) {
    const wasSweeping = stopSweep()
    const isGrip = Boolean(event.target.closest('[data-grip]'))
    const isMainButton = event.pointerType !== 'mouse' || event.button === 0
    const rect = frame.getBoundingClientRect()

    // Um segundo dedo não pode sobrescrever o arraste em andamento.
    if (drag) {
      return
    }

    if (!isMainButton || !isGrip || rect.width <= 0) {
      // A varredura parou no meio do caminho: volta ao centro (um clique num botão sobrepõe isto).
      if (wasSweeping) {
        returnToCenter()
      }
      return
    }

    drag = {
      id: event.pointerId,
      type: event.pointerType,
      startX: event.clientX,
      rect,
      active: false,
      offset: 0,
      resumeCenter: wasSweeping,
    }

    if (event.pointerType === 'mouse') {
      beginDrag(event)
    }
  }

  function pointerMove(event) {
    if (!drag || event.pointerId !== drag.id) {
      return
    }

    if (!drag.active) {
      if (Math.abs(event.clientX - drag.startX) > DEAD_ZONE_PX) {
        beginDrag(event)
      }
      return
    }

    const now = performance.now()

    state.target = percentAt(event.clientX) + drag.offset
    samples = [...recentSamples(samples, now), { time: now, percent: state.target }]

    if (isReducedMotion()) {
      state.position = clampPosition(state.target)
      render()
    }
  }

  function pointerUp(event) {
    if (!drag || event.pointerId !== drag.id) {
      return
    }

    const { active: wasActive, resumeCenter } = drag

    drag = null

    if (!wasActive) {
      // Toque que não virou arraste (a página rolou): se ele interrompeu a varredura, o divisor volta ao centro.
      if (resumeCenter) {
        returnToCenter()
      }
      return
    }

    delete root.dataset.pressed

    if (isReducedMotion()) {
      jumpTo(clampPosition(state.target))
      return
    }

    state.releaseVelocity = pointerVelocity(samples, performance.now())
    state.released = true
    requestFrame()
  }

  /* ---------- teclado e botões ---------- */

  function keyDown(event) {
    // Alt + seta é "voltar" no navegador: atalhos do sistema não são do slider.
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return
    }

    const next = positionFromKey(event.key, state.position, { large: event.shiftKey })

    if (next === null) {
      return
    }

    event.preventDefault()
    jumpTo(next)
  }

  // Leitores de tela (VoiceOver, TalkBack) mudam o valor do slider sem passar por teclas.
  function setPosition(value) {
    interruptSweep()
    jumpTo(clampPosition(value))
  }

  // Tocar em "Antes" (100) ou "Depois" (0) leva o divisor ao extremo.
  function goTo(goal) {
    stopSweep()

    if (isReducedMotion()) {
      jumpTo(goal)
      return
    }

    startSpring(goal, 0)
  }

  /* ---------- primeira vista ---------- */

  // Para a varredura onde ela está. Retorna se ela estava rodando.
  function stopSweep() {
    if (state.mode !== 'sweep') {
      return false
    }

    state.mode = 'idle'
    return true
  }

  function returnToCenter() {
    startSpring(INITIAL_POSITION, 0)
  }

  // Tecla ou foco no slider: a varredura para e o divisor volta ao centro, onde ele deve ficar.
  function interruptSweep() {
    if (stopSweep()) {
      returnToCenter()
    }
  }

  function runSweep() {
    if (destroyed || hasSwept || isReducedMotion() || state.mode !== 'idle') {
      return
    }

    hasSwept = true
    state.mode = 'sweep'
    state.sweepStart = performance.now()
    requestFrame()
  }

  // A figura entra com uma transição de opacidade e deslocamento (useReveal): a varredura espera
  // ela terminar, para não acontecer com a foto ainda aparecendo. Um quadro de espera dá tempo de a
  // transição começar antes de listá-la.
  function whenRevealSettled() {
    const reveal = frame.closest('[data-reveal]')

    if (!reveal || typeof reveal.getAnimations !== 'function') {
      return Promise.resolve()
    }

    return new Promise((resolve) => {
      requestAnimationFrame(() => {
        Promise.allSettled(reveal.getAnimations().map((animation) => animation.finished)).then(resolve)
      })
    })
  }

  // Uma vez só, com a moldura visível e as duas fotos prontas para desenhar.
  function sweepWhenVisible() {
    if (typeof IntersectionObserver !== 'function' || isReducedMotion()) {
      return
    }

    // Se decode() falhar (formato ou rede), a varredura roda mesmo assim: ela é só um convite
    // ao gesto, e uma foto que ainda não carregou não deve impedi-la.
    const decoded = Promise.all(
      [...frame.querySelectorAll('img')].map((image) =>
        image.decode ? image.decode().catch(() => undefined) : undefined,
      ),
    )

    // O navegador avisa já na primeira observação, mesmo com a moldura pouco visível:
    // só vale quando ela está ao menos 60% à mostra. Numa tela em que a moldura é mais alta
    // que a janela dividida por 0,6, isso nunca acontece e a varredura não roda; é aceitável.
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.intersectionRatio >= SWEEP_VISIBILITY - 0.01)) {
          return
        }

        observer.disconnect()
        decoded.then(whenRevealSettled).then(runSweep)
      },
      { threshold: SWEEP_VISIBILITY },
    )

    sweepObserver = observer
    observer.observe(frame)
  }

  /* ---------- anel de foco só para teclado, e ciclo de vida ---------- */

  // O foco que o arraste dá ao slider não deve mostrar anel; o de teclado, sim.
  function onWindowKeyDown() {
    root.dataset.keyboard = 'true'
    interruptSweep()
  }

  function onWindowPointerDown() {
    delete root.dataset.keyboard
  }

  const onFocus = () => interruptSweep()
  const resizeObserver = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null

  window.addEventListener('keydown', onWindowKeyDown, true)
  window.addEventListener('pointerdown', onWindowPointerDown, true)
  range.addEventListener('focus', onFocus)
  resizeObserver?.observe(frame)

  measure()
  commit()
  sweepWhenVisible()

  return {
    pointerDown,
    pointerMove,
    pointerUp,
    keyDown,
    setPosition,
    goTo,
    destroy() {
      destroyed = true
      cancelAnimationFrame(frameId)
      sweepObserver?.disconnect()
      resizeObserver?.disconnect()
      window.removeEventListener('keydown', onWindowKeyDown, true)
      window.removeEventListener('pointerdown', onWindowPointerDown, true)
      range.removeEventListener('focus', onFocus)
    },
  }
}
