// @vitest-environment jsdom
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HeroFigure } from './HeroFigure.jsx'
import {
  canAnimateFigure,
  createFrameHealth,
  createFrameLoop,
  createHeroMotion,
  isWebGLAvailable,
  lightLevelFromOpacities,
} from './heroMotion.js'
import { raysAt } from './heroRays.js'

vi.mock('./heroMotion.js', async (importOriginal) => ({
  ...(await importOriginal()),
  createHeroMotion: vi.fn(),
  createFrameLoop: vi.fn(),
  createFrameHealth: vi.fn(),
  canAnimateFigure: vi.fn(),
  isWebGLAvailable: vi.fn(),
  // Sem a espera da abertura do hero nos testes.
  FIGURE_START_DELAY_MS: 0,
  // Carência curta e relógio controlado nos testes da vigia.
  HEALTH_GRACE_MS: 1000,
}))

const ALT = /Figura feminina dourada/

let figure
let loop
let health

beforeEach(() => {
  figure = { render: vi.fn(), resize: vi.fn(), destroy: vi.fn() }
  loop = { start: vi.fn(), stop: vi.fn(), onFrame: null }
  isWebGLAvailable.mockReturnValue(true)
  canAnimateFigure.mockReturnValue(true)
  health = { record: vi.fn(() => true), reset: vi.fn() }
  createFrameHealth.mockReturnValue(health)
  createHeroMotion.mockResolvedValue(figure)
  createFrameLoop.mockImplementation(({ onFrame }) => {
    loop.onFrame = onFrame
    return loop
  })

  // O jsdom não implementa decode(), os observers nem requestIdleCallback.
  HTMLImageElement.prototype.decode = vi.fn().mockResolvedValue(undefined)
  vi.stubGlobal('requestIdleCallback', (callback) => setTimeout(callback, 0))
  vi.stubGlobal('cancelIdleCallback', (id) => clearTimeout(id))
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      disconnect() {}
    },
  )
  vi.stubGlobal('matchMedia', () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
})

afterEach(() => {
  cleanup()
  delete HTMLImageElement.prototype.decode
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

/** HeroFigure com as duas camadas de raios e o botão, como no Hero. */
function WithRays() {
  const raysRef = useRef(null)
  const shineRef = useRef(null)

  return (
    <>
      <div ref={raysRef}>
        <div data-testid="raio-a" />
        <div data-testid="raio-b" />
      </div>
      <a ref={shineRef} data-testid="botao" href="/agendar">
        Agendar
      </a>
      <HeroFigure raysRef={raysRef} shineRef={shineRef} />
    </>
  )
}

const canvasOf = (container) => container.querySelector('canvas')
const isReady = (container) => canvasOf(container).classList.contains('hero__canvas--ready')

/** Espera a figura entrar (a preparação do WebGL acontece depois da montagem). */
async function waitForFigure() {
  await waitFor(() => expect(createHeroMotion).toHaveBeenCalled())
  await act(async () => {})
}

describe('HeroFigure', () => {
  it('balança os raios a cada quadro, a partir do instante zero', () => {
    render(<WithRays />)
    expect(loop.start).toHaveBeenCalled()

    const layerA = screen.getByTestId('raio-a')
    const layerB = screen.getByTestId('raio-b')
    const rotationOf = (layer) => Number.parseFloat(layer.style.transform.slice('rotate('.length))

    act(() => loop.onFrame(0))
    expect(rotationOf(layerA)).toBe(-1.5)
    expect(Number(layerA.style.opacity)).toBe(1)
    expect(Number(layerB.style.opacity)).toBe(0.55)

    act(() => loop.onFrame(9.3))
    const [a, b] = raysAt(9.3)
    expect(rotationOf(layerA)).toBeCloseTo(a.rotate, 3)
    expect(Number(layerB.style.opacity)).toBeCloseTo(b.opacity, 3)
  })

  it('gira o brilho do botão no mesmo quadro dos raios, uma volta a cada 3 s', () => {
    render(<WithRays />)
    const button = screen.getByTestId('botao')
    const turnOf = () => Number.parseFloat(button.style.getPropertyValue('--shine-turn'))

    act(() => loop.onFrame(0))
    expect(turnOf()).toBe(0)

    act(() => loop.onFrame(1.5))
    expect(turnOf()).toBeCloseTo(0.5, 4)

    act(() => loop.onFrame(3.75))
    expect(turnOf()).toBeCloseTo(0.25, 4)
  })

  it('devolve o brilho do botão ao CSS ao desmontar', () => {
    const { unmount } = render(<WithRays />)
    act(() => loop.onFrame(1))
    const button = screen.getByTestId('botao')

    unmount()

    expect(button.style.getPropertyValue('--shine-turn')).toBe('')
  })

  it('devolve os raios ao CSS ao desmontar', () => {
    const { unmount } = render(<WithRays />)
    act(() => loop.onFrame(3))
    const layerA = screen.getByTestId('raio-a')

    unmount()

    expect(layerA.style.transform).toBe('')
    expect(layerA.style.opacity).toBe('')
    expect(loop.stop).toHaveBeenCalled()
  })

  it('prepara o WebGL só depois da montagem e mostra o canvas no primeiro quadro', async () => {
    const { container } = render(<HeroFigure />)
    expect(createHeroMotion).not.toHaveBeenCalled()

    await waitForFigure()
    expect(isReady(container)).toBe(false)

    act(() => loop.onFrame(4))
    expect(isReady(container)).toBe(true)
    expect(canvasOf(container).getAttribute('aria-hidden')).toBe('true')
  })

  it('a figura conta o tempo desde que entrou, com a luz dos raios', async () => {
    render(<HeroFigure />)
    await waitForFigure()

    act(() => loop.onFrame(4))
    act(() => loop.onFrame(5.5))

    const light = lightLevelFromOpacities(raysAt(5.5).map((ray) => ray.opacity))
    expect(figure.render).toHaveBeenNthCalledWith(1, 0, expect.any(Number))
    expect(figure.render).toHaveBeenNthCalledWith(2, 1.5, light)
  })

  it('sem WebGL, mantém só a imagem e os raios seguem balançando', async () => {
    isWebGLAvailable.mockReturnValue(false)
    const { container } = render(<WithRays />)
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)))

    expect(screen.getByRole('img', { name: ALT })).toBeTruthy()
    expect(createHeroMotion).not.toHaveBeenCalled()
    act(() => loop.onFrame(2))
    expect(screen.getByTestId('raio-a').style.transform).not.toBe('')
    expect(isReady(container)).toBe(false)
  })

  it('para o movimento com a figura fora da tela e retoma ao voltar', () => {
    let notify
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback) {
          notify = callback
        }
        observe() {}
        disconnect() {}
      },
    )
    render(<HeroFigure />)
    expect(loop.start).toHaveBeenCalledTimes(1)

    notify([{ isIntersecting: false }])
    expect(loop.stop).toHaveBeenCalled()

    notify([{ isIntersecting: true }])
    expect(loop.start).toHaveBeenCalledTimes(2)
  })

  it('para o movimento com a aba oculta', () => {
    render(<HeroFigure />)

    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    document.dispatchEvent(new Event('visibilitychange'))

    expect(loop.stop).toHaveBeenCalled()
  })

  it('não move nada com a preferência por movimento reduzido', async () => {
    vi.stubGlobal('matchMedia', () => ({
      matches: true,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
    render(<WithRays />)
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)))

    expect(createFrameLoop).not.toHaveBeenCalled()
    expect(createHeroMotion).not.toHaveBeenCalled()
    expect(screen.getByTestId('raio-a').style.transform).toBe('')
  })

  it('libera os recursos ao desmontar', async () => {
    const { unmount } = render(<HeroFigure />)
    await waitForFigure()

    unmount()

    expect(figure.destroy).toHaveBeenCalled()
    expect(loop.stop).toHaveBeenCalled()
  })

  it('se o desenho da figura falhar depois, volta para a imagem e os raios continuam', async () => {
    const { container } = render(<WithRays />)
    await waitForFigure()
    figure.render.mockImplementation(() => {
      throw new Error('falha de GL')
    })

    act(() => loop.onFrame(4))
    expect(isReady(container)).toBe(false)
    expect(figure.destroy).toHaveBeenCalled()

    figure.render.mockClear()
    act(() => loop.onFrame(6))
    expect(figure.render).not.toHaveBeenCalled()
    expect(screen.getByTestId('raio-a').style.transform).toContain('rotate(')
  })

  it('desmontar durante a preparação do WebGL libera a figura criada', async () => {
    let finish
    createHeroMotion.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const { unmount } = render(<HeroFigure />)
    await waitFor(() => expect(createHeroMotion).toHaveBeenCalled())

    unmount()
    await act(async () => finish(figure))

    expect(figure.destroy).toHaveBeenCalled()
  })

  it('com requestIdleCallback, só prepara o WebGL com a página ociosa', async () => {
    let idle
    vi.stubGlobal('requestIdleCallback', (callback) => {
      idle = callback
      return 1
    })
    vi.stubGlobal('cancelIdleCallback', vi.fn())
    render(<HeroFigure />)

    await waitFor(() => expect(idle).toBeTypeOf('function'))
    expect(createHeroMotion).not.toHaveBeenCalled()

    await act(async () => {
      idle()
    })
    await waitFor(() => expect(createHeroMotion).toHaveBeenCalled())
  })

  it('com economia de dados, não prepara a figura animada, e os raios seguem', async () => {
    canAnimateFigure.mockReturnValue(false)
    render(<WithRays />)
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)))

    expect(createHeroMotion).not.toHaveBeenCalled()
    act(() => loop.onFrame(2))
    expect(screen.getByTestId('raio-a').style.transform).toContain('rotate(')
  })

  it('durante a abertura, um ritmo baixo não desliga nada', async () => {
    const clockNow = vi.spyOn(performance, 'now').mockReturnValue(0)
    const { container } = render(<HeroFigure />)
    await waitForFigure()
    health.record.mockReturnValue(false)

    clockNow.mockReturnValue(500)
    act(() => loop.onFrame(4))

    expect(health.record).not.toHaveBeenCalled()
    expect(figure.destroy).not.toHaveBeenCalled()
    expect(isReady(container)).toBe(true)
  })

  it('com ritmo baixo, a figura vira imagem parada e, se continuar, os raios param', async () => {
    const clockNow = vi.spyOn(performance, 'now').mockReturnValue(0)
    let notify
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback) {
          notify = callback
        }
        observe() {}
        disconnect() {}
      },
    )
    const { container } = render(<HeroFigure />)
    await waitForFigure()
    act(() => loop.onFrame(4))
    expect(isReady(container)).toBe(true)

    clockNow.mockReturnValue(5000)
    health.record.mockReturnValue(false)
    act(() => loop.onFrame(5))
    expect(figure.destroy).toHaveBeenCalled()
    expect(isReady(container)).toBe(false)
    expect(loop.stop).not.toHaveBeenCalled()

    act(() => loop.onFrame(6))
    expect(loop.stop).toHaveBeenCalled()

    // Parado por lentidão, não volta a animar ao sair e voltar à tela.
    loop.start.mockClear()
    notify([{ isIntersecting: false }])
    notify([{ isIntersecting: true }])
    expect(loop.start).not.toHaveBeenCalled()
  })

  it('se o WebGL falhar ao iniciar, só a imagem continua', async () => {
    createHeroMotion.mockRejectedValue(new Error('falha de teste'))
    const { container } = render(<HeroFigure />)

    await waitForFigure()
    act(() => loop.onFrame(1))

    expect(screen.getByRole('img', { name: ALT })).toBeTruthy()
    expect(isReady(container)).toBe(false)
  })
})
