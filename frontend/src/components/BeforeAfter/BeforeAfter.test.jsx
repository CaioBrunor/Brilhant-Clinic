// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { aboutCopy } from '../../content/landing.js'
import { BeforeAfter } from './BeforeAfter.jsx'

const copy = aboutCopy.comparison
const originalRect = HTMLElement.prototype.getBoundingClientRect

beforeAll(() => {
  // O jsdom não implementa a captura de ponteiro usada durante o arraste.
  Element.prototype.setPointerCapture = vi.fn()
  // O jsdom não calcula layout: a moldura ocupa de x = 100 a x = 300.
  HTMLElement.prototype.getBoundingClientRect = () => ({ left: 100, width: 200 })
})

afterAll(() => {
  HTMLElement.prototype.getBoundingClientRect = originalRect
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

function stubReducedMotion(reduced) {
  vi.stubGlobal('matchMedia', () => ({
    matches: reduced,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

function renderComparison({ reduced = true } = {}) {
  stubReducedMotion(reduced)

  const { container, unmount } = render(
    <BeforeAfter before={<img src="antes.png" alt="Antes" />} after={<img src="depois.png" alt="Depois" />} copy={copy} />,
  )

  return {
    unmount,
    root: container.querySelector('.before-after'),
    frame: container.querySelector('.before-after__frame'),
    ruler: container.querySelector('.before-after__ruler'),
    slider: screen.getByRole('slider', { name: 'Divisor entre as fotos de antes e depois' }),
  }
}

const sheetOffset = (root) => root.style.getPropertyValue('--before-after-sheet')
const mouse = { pointerId: 1, pointerType: 'mouse', button: 0 }
const touch = { pointerId: 2, pointerType: 'touch', button: 0 }

describe('BeforeAfter: estrutura e acessibilidade', () => {
  it('começa com o divisor no centro da imagem', () => {
    const { root, slider } = renderComparison()

    expect(slider.value).toBe('50')
    expect(sheetOffset(root)).toBe('-100px')
    expect(root.dataset.side).toBe('even')
  })

  it('não põe nada sobre o rosto: sem alça, sem ícone e sem rótulos dentro da foto', () => {
    const { frame } = renderComparison()

    expect(frame.querySelector('svg')).toBeNull()
    expect(frame.querySelector('button')).toBeNull()
    expect(frame.textContent).toBe('')
  })

  it('tem os rótulos Antes e Depois como botões, com nome acessível próprio', () => {
    renderComparison()

    expect(screen.getByRole('button', { name: 'Ver o antes' }).textContent).toBe('Antes')
    expect(screen.getByRole('button', { name: 'Ver o depois' }).textContent).toBe('Depois')
  })

  it('descreve o slider para leitores de tela', () => {
    const { slider } = renderComparison()
    const description = document.getElementById(slider.getAttribute('aria-describedby'))

    expect(slider.getAttribute('aria-valuetext')).toBe('Mostrando 50% antes e 50% depois')
    expect(description.textContent).toBe(
      'Antes e depois de um caso real, com autorização da paciente. O resultado varia de pessoa para pessoa.',
    )
    expect(description.classList).toContain('visually-hidden')
  })

  it('a escala é decorativa e também arrasta', () => {
    const { ruler } = renderComparison()

    expect(ruler.getAttribute('aria-hidden')).toBe('true')
    expect(ruler.hasAttribute('data-grip')).toBe(true)
  })
})

describe('BeforeAfter: teclado', () => {
  it('move o divisor com as setas e anuncia a nova posição', () => {
    const { root, slider } = renderComparison()

    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    expect(slider.value).toBe('52')
    expect(slider.getAttribute('aria-valuetext')).toBe('Mostrando 52% antes e 48% depois')
    expect(sheetOffset(root)).toBe('-96px')

    fireEvent.keyDown(slider, { key: 'ArrowLeft', shiftKey: true })
    expect(slider.value).toBe('42')
  })

  it('move 10% com PageUp e PageDown', () => {
    const { slider } = renderComparison()

    fireEvent.keyDown(slider, { key: 'PageUp' })
    expect(slider.value).toBe('60')

    fireEvent.keyDown(slider, { key: 'PageDown' })
    fireEvent.keyDown(slider, { key: 'PageDown' })
    expect(slider.value).toBe('40')
  })

  it('vai aos extremos com Home e End', () => {
    const { slider } = renderComparison()

    fireEvent.keyDown(slider, { key: 'Home' })
    expect(slider.value).toBe('0')

    fireEvent.keyDown(slider, { key: 'End' })
    expect(slider.value).toBe('100')
  })

  it('não trata a seta com Alt, Ctrl ou Meta (Alt + seta esquerda é "voltar")', () => {
    const { slider } = renderComparison()

    for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
      const notPrevented = fireEvent.keyDown(slider, { key: 'ArrowLeft', [modifier]: true })

      expect(notPrevented).toBe(true)
      expect(slider.value).toBe('50')
    }
  })

  it('acompanha o slider nativo quando um leitor de tela muda o valor sem teclas', () => {
    const { root, slider } = renderComparison()

    fireEvent.input(slider, { target: { value: '30' } })

    expect(sheetOffset(root)).toBe('-140px')
    expect(slider.getAttribute('aria-valuetext')).toBe('Mostrando 30% antes e 70% depois')

    // O próximo ajuste parte do valor novo, sem voltar ao antigo.
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    expect(slider.value).toBe('32')
  })

  it('também aceita a mudança pelo evento change', () => {
    const { root, slider } = renderComparison()

    fireEvent.change(slider, { target: { value: '80' } })

    expect(sheetOffset(root)).toBe('-40px')
    expect(slider.getAttribute('aria-valuetext')).toBe('Mostrando 80% antes e 20% depois')
  })

  it('mostra o anel de foco só depois de usar o teclado', () => {
    const { root, frame } = renderComparison()

    fireEvent.keyDown(window, { key: 'Tab' })
    expect(root.dataset.keyboard).toBe('true')

    fireEvent.pointerDown(frame, { ...mouse, clientX: 150 })
    expect(root.dataset.keyboard).toBeUndefined()
  })
})

describe('BeforeAfter: botões Antes e Depois', () => {
  it('levam o divisor ao extremo (sem movimento, direto)', () => {
    const { root, slider } = renderComparison()

    fireEvent.click(screen.getByRole('button', { name: 'Ver o antes' }))
    expect(slider.value).toBe('100')
    expect(sheetOffset(root)).toBe('0px')
    expect(root.dataset.side).toBe('before')

    fireEvent.click(screen.getByRole('button', { name: 'Ver o depois' }))
    expect(slider.value).toBe('0')
    expect(sheetOffset(root)).toBe('-200px')
    expect(root.dataset.side).toBe('after')
  })

  it('levam o divisor ao extremo com a mola: a folha anda durante o movimento', () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
    const { root, slider } = renderComparison({ reduced: false })

    fireEvent.click(screen.getByRole('button', { name: 'Ver o depois' }))
    vi.advanceTimersByTime(100)

    // A folha já saiu do centro (-100px) rumo a -200px, mas o slider só assenta no fim.
    expect(Number.parseFloat(sheetOffset(root))).toBeLessThan(-110)
    expect(Number.parseFloat(sheetOffset(root))).toBeGreaterThan(-200)
    expect(slider.value).toBe('50')

    vi.advanceTimersByTime(1000)
    expect(slider.value).toBe('0')
    expect(sheetOffset(root)).toBe('-200px')
  })
})

describe('BeforeAfter: ponteiro', () => {
  it('acompanha o mouse durante o arraste e para ao soltar', () => {
    const { root, frame, slider } = renderComparison()

    fireEvent.pointerDown(frame, { ...mouse, clientX: 150 })
    expect(slider.value).toBe('25')
    expect(root.dataset.pressed).toBe('true')

    fireEvent.pointerMove(frame, { ...mouse, clientX: 260 })
    expect(sheetOffset(root)).toBe('-40px')

    fireEvent.pointerUp(frame, mouse)
    expect(slider.value).toBe('80')
    expect(root.dataset.pressed).toBeUndefined()

    fireEvent.pointerMove(frame, { ...mouse, clientX: 120 })
    expect(slider.value).toBe('80')
  })

  it('também arrasta pela escala abaixo da foto', () => {
    const { ruler, slider } = renderComparison()

    fireEvent.pointerDown(ruler, { ...mouse, clientX: 250 })

    expect(slider.value).toBe('75')
  })

  it('leva o foco para o slider ao arrastar', () => {
    const { frame, slider } = renderComparison()

    fireEvent.pointerDown(frame, { ...mouse, clientX: 150 })

    expect(document.activeElement).toBe(slider)
  })

  it('ignora o botão secundário do mouse', () => {
    const { frame, slider } = renderComparison()

    fireEvent.pointerDown(frame, { ...mouse, button: 2, clientX: 150 })

    expect(slider.value).toBe('50')
  })

  it('não passa de 0 nem de 100 quando o ponteiro sai da moldura', () => {
    const { frame, slider } = renderComparison()

    fireEvent.pointerDown(frame, { ...mouse, clientX: 150 })
    fireEvent.pointerMove(frame, { ...mouse, clientX: 900 })
    fireEvent.pointerUp(frame, mouse)

    expect(slider.value).toBe('100')
  })

  it('no toque, só arrasta depois da zona morta e agarra de onde o divisor está', () => {
    const { frame, slider } = renderComparison()

    fireEvent.pointerDown(frame, { ...touch, clientX: 150 })
    fireEvent.pointerMove(frame, { ...touch, clientX: 153 })
    fireEvent.pointerUp(frame, touch)
    expect(slider.value).toBe('50')

    fireEvent.pointerDown(frame, { ...touch, clientX: 150 })
    fireEvent.pointerMove(frame, { ...touch, clientX: 170 })
    fireEvent.pointerMove(frame, { ...touch, clientX: 200 })
    fireEvent.pointerUp(frame, touch)
    expect(slider.value).toBe('65')
  })

  it('um toque curto, sem movimento, não muda o divisor', () => {
    const { frame, slider } = renderComparison()

    fireEvent.pointerDown(frame, { ...touch, clientX: 280 })
    fireEvent.pointerUp(frame, touch)

    expect(slider.value).toBe('50')
  })

  it('um segundo dedo não sequestra o arraste em andamento', () => {
    const { root, frame, slider } = renderComparison()
    const secondFinger = { pointerId: 3, pointerType: 'touch', button: 0 }

    fireEvent.pointerDown(frame, { ...touch, clientX: 150 })
    fireEvent.pointerMove(frame, { ...touch, clientX: 170 })
    expect(root.dataset.pressed).toBe('true')

    fireEvent.pointerDown(frame, { ...secondFinger, clientX: 280 })
    fireEvent.pointerMove(frame, { ...secondFinger, clientX: 290 })
    fireEvent.pointerUp(frame, secondFinger)
    expect(root.dataset.pressed).toBe('true')

    fireEvent.pointerUp(frame, touch)
    expect(root.dataset.pressed).toBeUndefined()
    expect(slider.value).toBe('50')
  })

  it('com movimento, soltar o primeiro dedo encerra o laço mesmo com um segundo dedo', async () => {
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
    const { root, frame, slider } = renderComparison({ reduced: false })

    fireEvent.pointerDown(frame, { ...mouse, clientX: 150 })
    fireEvent.pointerDown(frame, { pointerId: 3, pointerType: 'touch', button: 0, clientX: 280 })
    fireEvent.pointerUp(frame, mouse)
    await vi.advanceTimersByTimeAsync(1000)

    expect(root.dataset.pressed).toBeUndefined()
    expect(slider.value).toBe('25')
  })

  it('perder a captura do ponteiro encerra o arraste', () => {
    const { root, frame } = renderComparison()

    fireEvent.pointerDown(frame, { ...mouse, clientX: 150 })
    expect(root.dataset.pressed).toBe('true')

    fireEvent.lostPointerCapture(frame, mouse)
    expect(root.dataset.pressed).toBeUndefined()
  })

  it('cancelar o toque (a página começou a rolar) não move o divisor', () => {
    const { frame, slider } = renderComparison()

    fireEvent.pointerDown(frame, { ...touch, clientX: 150 })
    fireEvent.pointerCancel(frame, touch)
    fireEvent.pointerMove(frame, { ...touch, clientX: 250 })

    expect(slider.value).toBe('50')
  })
})

describe('BeforeAfter: varredura de entrada', () => {
  const fakeFrames = { toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] }
  const originalDecode = HTMLImageElement.prototype.decode
  let observers

  // Observador que só avisa quando o teste manda, e respeita o limite de visibilidade pedido.
  function stubObserver() {
    observers = []

    class ControlledObserver {
      constructor(callback, options) {
        this.callback = callback
        this.options = options
        this.disconnect = vi.fn()
        observers.push(this)
      }

      observe() {}

      // Avisa como o navegador faria: só ao cruzar o limite, com a razão visível.
      show(ratio) {
        if (ratio >= this.options.threshold) {
          this.callback([{ isIntersecting: ratio > 0, intersectionRatio: ratio }])
        }
      }

      // Aviso inicial do navegador, que vem mesmo abaixo do limite.
      initial(ratio) {
        this.callback([{ isIntersecting: ratio > 0, intersectionRatio: ratio }])
      }
    }

    vi.stubGlobal('IntersectionObserver', ControlledObserver)
  }

  // Simula decode() das fotos: resolve quando o teste mandar.
  function stubDecode() {
    const pending = []

    HTMLImageElement.prototype.decode = vi.fn(
      () => new Promise((resolve, reject) => pending.push({ resolve, reject })),
    )

    return pending
  }

  afterEach(() => {
    HTMLImageElement.prototype.decode = originalDecode
    delete HTMLElement.prototype.getAnimations
  })

  async function runSweepAndCollect(root) {
    const seen = []

    for (let elapsed = 0; elapsed < 1800; elapsed += 20) {
      await vi.advanceTimersByTimeAsync(20)
      seen.push(Number.parseFloat(sheetOffset(root)))
    }

    return seen
  }

  it('passa por 76% e 24% e termina no centro', async () => {
    vi.useFakeTimers(fakeFrames)
    stubObserver()
    const { root } = renderComparison({ reduced: false })

    observers[0].show(0.8)
    const seen = await runSweepAndCollect(root)

    // Folha = posição * 2 - 200 (moldura de 200 px).
    expect(observers[0].options.threshold).toBe(0.6)
    expect(Math.max(...seen)).toBeGreaterThan(-200 + 2 * 75)
    expect(Math.min(...seen)).toBeLessThan(-200 + 2 * 25)
    expect(seen.at(-1)).toBe(-100)
  })

  it('só varre com 60% da moldura visível, mesmo que o navegador avise antes', async () => {
    vi.useFakeTimers(fakeFrames)
    stubObserver()
    const { root } = renderComparison({ reduced: false })

    observers[0].initial(0.3)
    expect((await runSweepAndCollect(root)).every((offset) => offset === -100)).toBe(true)

    observers[0].show(0.65)
    const seen = await runSweepAndCollect(root)

    expect(Math.max(...seen)).toBeGreaterThan(-100)
  })

  it('varre uma vez só: um segundo aviso do observador não repete', async () => {
    vi.useFakeTimers(fakeFrames)
    stubObserver()
    const { root } = renderComparison({ reduced: false })

    observers[0].show(0.8)
    await runSweepAndCollect(root)

    observers[0].show(0.9)
    const second = await runSweepAndCollect(root)

    expect(second.every((offset) => offset === -100)).toBe(true)
  })

  it('espera as duas fotos serem decodificadas, e varre mesmo se a decodificação falhar', async () => {
    vi.useFakeTimers(fakeFrames)
    stubObserver()
    const pending = stubDecode()
    const { root } = renderComparison({ reduced: false })

    observers[0].show(0.8)
    expect(pending).toHaveLength(2)
    expect((await runSweepAndCollect(root)).every((offset) => offset === -100)).toBe(true)

    pending[0].resolve()
    pending[1].reject(new Error('falha ao decodificar'))
    const seen = await runSweepAndCollect(root)

    expect(Math.max(...seen)).toBeGreaterThan(-100)
  })

  it('espera a figura terminar a revelação de entrada da seção', async () => {
    vi.useFakeTimers(fakeFrames)
    stubObserver()
    let finishReveal
    const revealFinished = new Promise((resolve) => {
      finishReveal = resolve
    })

    HTMLElement.prototype.getAnimations = () => [{ finished: revealFinished }]
    stubReducedMotion(false)
    const { container } = render(
      <figure data-reveal="left">
        <BeforeAfter before={<img src="a.png" alt="" />} after={<img src="d.png" alt="" />} copy={copy} />
      </figure>,
    )
    const root = container.querySelector('.before-after')

    observers[0].show(0.8)
    expect((await runSweepAndCollect(root)).every((offset) => offset === -100)).toBe(true)

    finishReveal()
    const seen = await runSweepAndCollect(root)

    expect(Math.max(...seen)).toBeGreaterThan(-100)
  })

  it('o primeiro toque na moldura cancela a varredura', async () => {
    vi.useFakeTimers(fakeFrames)
    stubObserver()
    const { frame, slider } = renderComparison({ reduced: false })

    observers[0].show(0.8)
    await vi.advanceTimersByTimeAsync(300)
    fireEvent.pointerDown(frame, { ...mouse, clientX: 150 })
    fireEvent.pointerUp(frame, mouse)
    await vi.advanceTimersByTimeAsync(2000)

    expect(slider.value).toBe('25')
  })

  it('qualquer tecla cancela a varredura e o divisor volta ao centro', async () => {
    vi.useFakeTimers(fakeFrames)
    stubObserver()
    const { root, slider } = renderComparison({ reduced: false })

    observers[0].show(0.8)
    await vi.advanceTimersByTimeAsync(300)
    expect(sheetOffset(root)).not.toBe('-100px')

    fireEvent.keyDown(window, { key: 'Tab' })
    await vi.advanceTimersByTimeAsync(1000)

    expect(sheetOffset(root)).toBe('-100px')
    expect(slider.value).toBe('50')
  })

  it('o foco no slider cancela a varredura e o divisor volta ao centro', async () => {
    vi.useFakeTimers(fakeFrames)
    stubObserver()
    const { root, slider } = renderComparison({ reduced: false })

    observers[0].show(0.8)
    await vi.advanceTimersByTimeAsync(300)

    slider.focus()
    await vi.advanceTimersByTimeAsync(1000)

    expect(sheetOffset(root)).toBe('-100px')
  })

  it('rolar com o dedo sobre a foto (toque cancelado) cancela a varredura e volta ao centro', async () => {
    vi.useFakeTimers(fakeFrames)
    stubObserver()
    const { root, frame } = renderComparison({ reduced: false })

    observers[0].show(0.8)
    await vi.advanceTimersByTimeAsync(300)
    fireEvent.pointerDown(frame, { ...touch, clientX: 150 })
    fireEvent.pointerCancel(frame, touch)
    await vi.advanceTimersByTimeAsync(1000)

    expect(sheetOffset(root)).toBe('-100px')
  })

  it('não roda com movimento reduzido', () => {
    stubObserver()

    renderComparison({ reduced: true })

    expect(observers).toHaveLength(0)
  })

  it('desmontar antes de a moldura aparecer solta o observador', () => {
    stubObserver()
    const { unmount } = renderComparison({ reduced: false })

    expect(observers[0].disconnect).not.toHaveBeenCalled()
    unmount()

    expect(observers[0].disconnect).toHaveBeenCalled()
  })

  it('desmontar no meio da varredura cancela o laço de animação', async () => {
    vi.useFakeTimers(fakeFrames)
    stubObserver()
    const { root, unmount } = renderComparison({ reduced: false })

    observers[0].show(0.8)
    await vi.advanceTimersByTimeAsync(300)
    unmount()
    const frozen = sheetOffset(root)
    await vi.advanceTimersByTimeAsync(2000)

    expect(frozen).not.toBe('-100px')
    expect(sheetOffset(root)).toBe(frozen)
    expect(() => fireEvent.keyDown(window, { key: 'a' })).not.toThrow()
  })
})
