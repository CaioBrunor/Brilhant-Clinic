// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { revealProps } from '../utils/reveal.js'
import { useReveal } from './useReveal.js'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function Section() {
  const ref = useRef(null)
  useReveal(ref)

  return (
    <section ref={ref}>
      <p data-testid="primeiro" {...revealProps('up')}>
        Primeiro
      </p>
      <p data-testid="segundo" {...revealProps('left', 2)}>
        Segundo
      </p>
      <p data-testid="comum">Sem revelação</p>
    </section>
  )
}

function stubObserver() {
  const instances = []

  class FakeObserver {
    constructor(callback) {
      this.callback = callback
      this.observed = new Set()
      instances.push(this)
    }

    observe = (element) => this.observed.add(element)
    unobserve = (element) => this.observed.delete(element)
    disconnect = () => this.observed.clear()
  }

  vi.stubGlobal('IntersectionObserver', FakeObserver)

  return {
    last: () => instances.at(-1),
    show(element) {
      const observer = instances.at(-1)
      observer.callback([{ target: element, isIntersecting: true }])
    },
  }
}

function stubMotion(reduce) {
  vi.stubGlobal('matchMedia', () => ({
    matches: reduce,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

describe('useReveal', () => {
  it('marca como pendente só o que tem data-reveal', () => {
    stubMotion(false)
    stubObserver()
    const { getByTestId } = render(<Section />)

    expect(getByTestId('primeiro').dataset.revealState).toBe('pending')
    expect(getByTestId('segundo').dataset.revealState).toBe('pending')
    expect(getByTestId('comum').dataset.revealState).toBeUndefined()
  })

  it('mostra o elemento quando ele entra na tela e para de observá-lo', () => {
    stubMotion(false)
    const observer = stubObserver()
    const { getByTestId } = render(<Section />)
    const first = getByTestId('primeiro')

    observer.show(first)

    expect(first.dataset.revealState).toBe('shown')
    expect(observer.last().observed.has(first)).toBe(false)
    expect(getByTestId('segundo').dataset.revealState).toBe('pending')
  })

  it('não esconde nada sem IntersectionObserver', () => {
    stubMotion(false)
    vi.stubGlobal('IntersectionObserver', undefined)
    const { getByTestId } = render(<Section />)

    expect(getByTestId('primeiro').dataset.revealState).toBeUndefined()
  })

  it('não esconde nada com movimento reduzido', () => {
    stubMotion(true)
    stubObserver()
    const { getByTestId } = render(<Section />)

    expect(getByTestId('primeiro').dataset.revealState).toBeUndefined()
  })

  it('solta o observador ao desmontar', () => {
    stubMotion(false)
    const observer = stubObserver()
    const { unmount } = render(<Section />)

    unmount()

    expect(observer.last().observed.size).toBe(0)
  })
})

describe('revealProps', () => {
  it('indica o tipo e o atraso escalonado', () => {
    expect(revealProps('right', 3)).toEqual({
      'data-reveal': 'right',
      style: { '--reveal-delay': '270ms' },
    })
  })

  it('sem passo, não tem atraso', () => {
    expect(revealProps('scale').style['--reveal-delay']).toBe('0ms')
  })
})
