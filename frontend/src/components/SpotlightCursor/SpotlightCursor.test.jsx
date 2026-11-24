// @vitest-environment jsdom
import { act, cleanup, render } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SpotlightCursor } from './SpotlightCursor.jsx'

let frames

function stubMedia(matches) {
  vi.stubGlobal('matchMedia', () => ({ matches, addEventListener() {}, removeEventListener() {} }))
}

function move(target, { x = 120, y = 80, pointerType = 'mouse' } = {}) {
  const event = new Event('pointermove', { bubbles: true })
  Object.assign(event, { clientX: x, clientY: y, pointerType })
  act(() => {
    target.dispatchEvent(event)
  })
}

beforeEach(() => {
  frames = []
  vi.stubGlobal('requestAnimationFrame', (callback) => frames.push(callback))
  vi.stubGlobal('cancelAnimationFrame', () => {})
  stubMedia(true)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const spotOf = (container) => container.querySelector('.spotlight-cursor')

describe('SpotlightCursor', () => {
  it('começa escondido e decorativo', () => {
    const { container } = render(<SpotlightCursor />)

    expect(spotOf(container).dataset.visible).toBe('false')
    expect(spotOf(container).getAttribute('aria-hidden')).toBe('true')
  })

  it('segue o mouse, movendo só por transform, um quadro por vez', () => {
    const { container } = render(<SpotlightCursor />)

    move(document.body, { x: 120, y: 80 })
    move(document.body, { x: 130, y: 90 })

    expect(spotOf(container).dataset.visible).toBe('true')
    expect(frames).toHaveLength(1)
    act(() => frames.shift()())
    expect(spotOf(container).style.transform).toMatch(/^translate3d\(130px, 90px, 0(px)?\)$/)
  })

  it('fica mais forte sobre áreas com data-spotlight="strong" (o hero)', () => {
    const { container } = render(
      <>
        <SpotlightCursor />
        <section data-spotlight="strong">
          <p>hero</p>
        </section>
      </>,
    )

    move(container.querySelector('p'))
    expect(spotOf(container).dataset.zone).toBe('strong')

    move(document.body)
    expect(spotOf(container).dataset.zone).toBe('normal')
    expect(spotOf(container).dataset.visible).toBe('true')
  })

  it('ao rolar com o mouse parado, confere a área sob o cursor', () => {
    const { container } = render(
      <>
        <SpotlightCursor />
        <section data-spotlight="strong">
          <p>hero</p>
        </section>
      </>,
    )
    move(container.querySelector('p'), { x: 40, y: 50 })
    expect(spotOf(container).dataset.zone).toBe('strong')

    // O jsdom não tem elementFromPoint: o hero saiu de baixo do cursor.
    const elementFromPoint = vi.fn(() => document.body)
    document.elementFromPoint = elementFromPoint
    act(() => {
      window.dispatchEvent(new Event('scroll'))
      window.dispatchEvent(new Event('scroll'))
    })
    act(() => frames.splice(0).forEach((frame) => frame()))
    delete document.elementFromPoint

    expect(elementFromPoint).toHaveBeenCalledTimes(1)
    expect(elementFromPoint).toHaveBeenCalledWith(40, 50)
    expect(spotOf(container).dataset.zone).toBe('normal')
  })

  it('ignora toque e caneta', () => {
    const { container } = render(<SpotlightCursor />)

    move(document.body, { pointerType: 'touch' })

    expect(spotOf(container).dataset.visible).toBe('false')
    expect(frames).toHaveLength(0)
  })

  it('não liga sem mouse ou com "reduzir movimento"', () => {
    stubMedia(false)
    const { container } = render(<SpotlightCursor />)

    move(document.body)

    expect(spotOf(container).dataset.visible).toBe('false')
    expect(frames).toHaveLength(0)
  })
})
