import { describe, expect, it } from 'vitest'
import { createGlowTracker, pointerToGlowVars } from './glowTracker.js'

function createFakeCard() {
  const properties = {}

  return { style: { setProperty: (name, value) => (properties[name] = value) }, properties }
}

function createFakeEnvironment({ withObserver = true } = {}) {
  const listeners = new Map()
  let pendingFrame = null
  let observerCallback = null
  const observed = new Set()
  let observerDisconnected = false

  return {
    target: {
      addEventListener: (type, listener) => listeners.set(type, listener),
      removeEventListener: (type, listener) => {
        if (listeners.get(type) === listener) {
          listeners.delete(type)
        }
      },
    },
    viewport: () => ({ width: 1000, height: 500 }),
    requestFrame: (callback) => {
      pendingFrame = callback

      return 1
    },
    cancelFrame: () => {
      pendingFrame = null
    },
    createObserver: withObserver
      ? (callback) => {
          observerCallback = callback

          return {
            observe: (element) => observed.add(element),
            unobserve: (element) => observed.delete(element),
            disconnect: () => {
              observed.clear()
              observerDisconnected = true
            },
          }
        }
      : null,
    // Simula o IntersectionObserver avisando que o card entrou ou saiu da tela.
    setVisible: (card, isIntersecting) => observerCallback([{ target: card, isIntersecting }]),
    move: (clientX, clientY) => listeners.get('pointermove')?.({ clientX, clientY }),
    flushFrame: () => {
      const frame = pendingFrame
      pendingFrame = null
      frame?.()
    },
    hasPendingFrame: () => pendingFrame !== null,
    listenerCount: () => listeners.size,
    observedCount: () => observed.size,
    wasObserverDisconnected: () => observerDisconnected,
  }
}

describe('pointerToGlowVars', () => {
  it('devolve a posição em pixels e a proporção da janela', () => {
    expect(pointerToGlowVars(250, 100, 1000, 500)).toEqual({ x: '250', y: '100', xp: '0.25', yp: '0.2' })
  })

  it('não quebra com uma janela sem tamanho', () => {
    expect(pointerToGlowVars(10, 10, 0, 0)).toEqual({ x: '10', y: '10', xp: '0', yp: '0' })
  })
})

describe('createGlowTracker', () => {
  it('não escuta o ponteiro enquanto nenhum card estiver visível', () => {
    const environment = createFakeEnvironment()
    const tracker = createGlowTracker(environment)

    tracker.attach(createFakeCard())

    expect(environment.listenerCount()).toBe(0)
  })

  it('escuta o ponteiro só enquanto houver algum card visível', () => {
    const environment = createFakeEnvironment()
    const tracker = createGlowTracker(environment)
    const first = createFakeCard()
    const second = createFakeCard()
    tracker.attach(first)
    tracker.attach(second)

    environment.setVisible(first, true)
    environment.setVisible(second, true)
    expect(environment.listenerCount()).toBe(1)

    environment.setVisible(first, false)
    expect(environment.listenerCount()).toBe(1)

    environment.setVisible(second, false)
    expect(environment.listenerCount()).toBe(0)
  })

  it('grava as variáveis só nos cards visíveis, uma vez por quadro', () => {
    const environment = createFakeEnvironment()
    const tracker = createGlowTracker(environment)
    const visible = createFakeCard()
    const hidden = createFakeCard()
    tracker.attach(visible)
    tracker.attach(hidden)
    environment.setVisible(visible, true)

    environment.move(100, 50)
    environment.move(500, 250)
    expect(visible.properties['--x']).toBeUndefined()

    environment.flushFrame()
    expect(visible.properties).toMatchObject({ '--x': '500', '--y': '250', '--xp': '0.5', '--yp': '0.5' })
    expect(hidden.properties).toEqual({})
  })

  it('um card que entra na tela já recebe a última posição do ponteiro', () => {
    const environment = createFakeEnvironment()
    const tracker = createGlowTracker(environment)
    const early = createFakeCard()
    const late = createFakeCard()
    tracker.attach(early)
    tracker.attach(late)
    environment.setVisible(early, true)
    environment.move(200, 100)
    environment.flushFrame()

    environment.setVisible(late, true)

    expect(late.properties).toMatchObject({ '--x': '200', '--y': '100' })
  })

  it('quando o último card visível sai, cancela o quadro pendente', () => {
    const environment = createFakeEnvironment()
    const tracker = createGlowTracker(environment)
    const card = createFakeCard()
    tracker.attach(card)
    environment.setVisible(card, true)
    environment.move(100, 50)

    environment.setVisible(card, false)

    expect(environment.hasPendingFrame()).toBe(false)
  })

  it('soltar o último card desconecta o observador e o ouvinte', () => {
    const environment = createFakeEnvironment()
    const tracker = createGlowTracker(environment)
    const card = createFakeCard()
    const release = tracker.attach(card)
    environment.setVisible(card, true)

    release()

    expect(environment.listenerCount()).toBe(0)
    expect(environment.observedCount()).toBe(0)
    expect(environment.wasObserverDisconnected()).toBe(true)
  })

  it('soltar duas vezes o mesmo card não desbalanceia a contagem', () => {
    const environment = createFakeEnvironment()
    const tracker = createGlowTracker(environment)
    const first = createFakeCard()
    const second = createFakeCard()
    const releaseFirst = tracker.attach(first)
    tracker.attach(second)
    environment.setVisible(second, true)

    releaseFirst()
    releaseFirst()

    expect(environment.listenerCount()).toBe(1)
  })

  it('sem IntersectionObserver, trata todos os cards como visíveis', () => {
    const environment = createFakeEnvironment({ withObserver: false })
    const tracker = createGlowTracker(environment)
    const card = createFakeCard()
    tracker.attach(card)

    expect(environment.listenerCount()).toBe(1)
    environment.move(300, 150)
    environment.flushFrame()
    expect(card.properties['--x']).toBe('300')
  })
})
