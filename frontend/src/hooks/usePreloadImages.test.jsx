// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { useRef } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { usePreloadImages } from './usePreloadImages.js'

const URLS = ['/a.webp', '/b.webp', '/c.webp']

let requested
let observers

function Probe() {
  const ref = useRef(null)
  usePreloadImages(URLS, ref)

  return <div ref={ref} />
}

beforeEach(() => {
  requested = []
  observers = []

  vi.stubGlobal(
    'Image',
    class {
      set src(url) {
        requested.push(url)
      }
    },
  )
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function stubObserver() {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback, options) {
        this.callback = callback
        this.options = options
        this.disconnected = false
        observers.push(this)
      }

      observe() {}
      disconnect() {
        this.disconnected = true
      }
    },
  )
}

describe('usePreloadImages', () => {
  it('só carrega quando o elemento chega perto da tela', () => {
    stubObserver()
    render(<Probe />)

    expect(requested).toEqual([])

    observers[0].callback([{ isIntersecting: true }])

    expect(requested).toEqual(URLS)
  })

  it('observa com margem, para começar antes de aparecer', () => {
    stubObserver()
    render(<Probe />)

    expect(observers[0].options.rootMargin).toMatch(/px/)
  })

  it('carrega uma vez só e solta o observador depois', () => {
    stubObserver()
    render(<Probe />)

    observers[0].callback([{ isIntersecting: true }])

    expect(observers[0].disconnected).toBe(true)
  })

  it('não carrega nada se sair antes de chegar perto', () => {
    stubObserver()
    const { unmount } = render(<Probe />)

    unmount()

    expect(observers[0].disconnected).toBe(true)
    expect(requested).toEqual([])
  })

  it('sem IntersectionObserver, carrega na hora', () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    render(<Probe />)

    expect(requested).toEqual(URLS)
  })
})
