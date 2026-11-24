// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react'
import { StrictMode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MaskedImageReveal } from './MaskedImageReveal.jsx'

let observers

function stubIntersectionObserver() {
  observers = []

  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback) {
        this.callback = callback
        this.disconnected = false
        observers.push(this)
      }

      observe() {}
      unobserve() {}
      disconnect() {
        this.disconnected = true
      }
    },
  )
}

const activeObservers = () => observers.filter((observer) => !observer.disconnected)

// Avisa o componente de que o SVG entrou ou saiu da tela.
function setInView(isIntersecting) {
  act(() => {
    activeObservers()[0].callback([{ isIntersecting }])
  })
}

function setTabVisibility(state) {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })
  act(() => {
    document.dispatchEvent(new Event('visibilitychange'))
  })
}

function stubReducedMotion(reduce) {
  vi.stubGlobal('matchMedia', () => ({
    matches: reduce,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

function elapse(seconds) {
  act(() => {
    vi.advanceTimersByTime(seconds * 1000)
  })
}

function scalesIn(container) {
  return [...container.querySelectorAll('clipPath rect')].map((rect) =>
    Number(/scale\(([^)]+)\)/.exec(rect.getAttribute('transform'))[1]),
  )
}

const baseProps = { src: '/a.webp', title: 'Imagem de teste', shape: 'bento', restartToken: 0, loop: true }

beforeEach(() => {
  // Só os quadros e o relógio são falsos: `vi.getTimerCount()` conta os quadros pendentes.
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
  stubIntersectionObserver()
  stubReducedMotion(false)
})

afterEach(() => {
  cleanup()
  delete document.visibilityState
  vi.restoreAllMocks()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('MaskedImageReveal: classe', () => {
  it('soma a classe recebida à classe própria do SVG', () => {
    const { container } = render(<MaskedImageReveal {...baseProps} className="extra" />)

    const svg = container.querySelector('svg')

    expect(svg.classList.contains('masked-image')).toBe(true)
    expect(svg.classList.contains('extra')).toBe(true)
  })

  it('sem classe recebida, fica só com a própria', () => {
    const { container } = render(<MaskedImageReveal {...baseProps} />)

    expect(container.querySelector('svg').getAttribute('class')).toBe('masked-image')
  })
})

describe('MaskedImageReveal: animação', () => {
  it('começa recortado a zero e as formas crescem com o tempo', () => {
    const { container } = render(<MaskedImageReveal {...baseProps} />)

    expect(scalesIn(container)).toEqual(Array(6).fill(0))

    elapse(1.5)

    expect(Math.min(...scalesIn(container))).toBeGreaterThan(0.9)
  })

  it('sem laço, toca só a entrada, deixa a imagem inteira e para de pedir quadros', () => {
    const { container } = render(<MaskedImageReveal {...baseProps} loop={false} />)

    elapse(3)

    expect(scalesIn(container)).toEqual(Array(6).fill(1))
    expect(vi.getTimerCount()).toBe(0)
  })

  it('com laço, avisa a pausa uma vez por ciclo e usa sempre a função mais recente', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = render(<MaskedImageReveal {...baseProps} onCyclePause={first} />)

    rerender(<MaskedImageReveal {...baseProps} onCyclePause={second} />)
    elapse(5.6)

    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('na pausa, com tudo recortado, não regrava as formas a cada quadro', () => {
    const { container } = render(<MaskedImageReveal {...baseProps} />)
    elapse(5.5)
    expect(scalesIn(container)).toEqual(Array(6).fill(0))

    const writes = vi.spyOn(Element.prototype, 'setAttribute')
    elapse(0.5)

    expect(writes).not.toHaveBeenCalled()
  })

  it('reiniciar pelo restartToken volta tudo a zero', () => {
    const { container, rerender } = render(<MaskedImageReveal {...baseProps} />)
    elapse(3)
    expect(Math.max(...scalesIn(container))).toBeGreaterThan(0.9)

    rerender(<MaskedImageReveal {...baseProps} restartToken={1} />)

    expect(scalesIn(container)).toEqual(Array(6).fill(0))
  })

  it('trocar o desenho não deixa peças novas sem escala', () => {
    const { container, rerender } = render(<MaskedImageReveal {...baseProps} />)
    elapse(3)

    rerender(<MaskedImageReveal {...baseProps} shape="grid" />)

    expect(scalesIn(container)).toHaveLength(9)
  })

  it('com movimento reduzido, mostra a imagem inteira, sem recorte nem quadros', () => {
    stubReducedMotion(true)
    const { container } = render(<MaskedImageReveal {...baseProps} />)

    expect(container.querySelector('clipPath')).toBeNull()
    expect(vi.getTimerCount()).toBe(0)
  })
})

describe('MaskedImageReveal: ciclo de vida', () => {
  it('pede quadros enquanto está na tela', () => {
    render(<MaskedImageReveal {...baseProps} />)

    expect(vi.getTimerCount()).toBe(1)
  })

  it('pausa fora da tela e retoma ao voltar', () => {
    render(<MaskedImageReveal {...baseProps} />)

    setInView(false)
    expect(vi.getTimerCount()).toBe(0)

    setInView(true)
    expect(vi.getTimerCount()).toBe(1)
  })

  it('pausa com a aba oculta e retoma ao voltar', () => {
    render(<MaskedImageReveal {...baseProps} />)

    setTabVisibility('hidden')
    expect(vi.getTimerCount()).toBe(0)

    setTabVisibility('visible')
    expect(vi.getTimerCount()).toBe(1)
  })

  it('com a aba oculta e fora da tela, voltar a só uma das duas não retoma', () => {
    render(<MaskedImageReveal {...baseProps} />)
    setInView(false)
    setTabVisibility('hidden')

    setTabVisibility('visible')

    expect(vi.getTimerCount()).toBe(0)
  })

  it('o tempo parado não conta: a animação continua de onde parou', () => {
    const { container } = render(<MaskedImageReveal {...baseProps} />)
    elapse(0.3)
    const before = scalesIn(container)

    setInView(false)
    elapse(60)
    setInView(true)

    expect(scalesIn(container)).toEqual(before)
  })

  it('ao desmontar, cancela o quadro, desconecta o observador e solta o ouvinte', () => {
    const removeListener = vi.spyOn(document, 'removeEventListener')
    const { unmount } = render(<MaskedImageReveal {...baseProps} />)
    expect(vi.getTimerCount()).toBe(1)

    unmount()

    expect(vi.getTimerCount()).toBe(0)
    expect(activeObservers()).toHaveLength(0)
    expect(removeListener).toHaveBeenCalledWith('visibilitychange', expect.any(Function))
  })

  it('no StrictMode não duplica quadros nem observadores', () => {
    render(
      <StrictMode>
        <MaskedImageReveal {...baseProps} />
      </StrictMode>,
    )

    expect(vi.getTimerCount()).toBe(1)
    expect(activeObservers()).toHaveLength(1)
  })

  it('no StrictMode, desmontar também deixa tudo limpo', () => {
    const { unmount } = render(
      <StrictMode>
        <MaskedImageReveal {...baseProps} />
      </StrictMode>,
    )

    unmount()

    expect(vi.getTimerCount()).toBe(0)
    expect(activeObservers()).toHaveLength(0)
  })
})
