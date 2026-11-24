// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.resetModules()
})

// O observador do brilho é um só para a página inteira: cada teste importa o módulo de novo.
async function loadButton() {
  const { Button } = await import('./Button.jsx')
  return Button
}

/** IntersectionObserver de mentira, que o teste aciona à mão. */
function stubObserver() {
  const state = { notify: null, observed: new Set() }
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback) {
        state.notify = callback
      }
      observe(element) {
        state.observed.add(element)
      }
      unobserve(element) {
        state.observed.delete(element)
      }
    },
  )
  return state
}

describe('Button', () => {
  it('renderiza <button>, link interno ou link externo em nova aba', async () => {
    const Button = await loadButton()
    render(
      <MemoryRouter>
        <Button>Recarregar</Button>
        <Button to="/agendar">Agendar</Button>
        <Button href="https://example.com/">Mapa</Button>
      </MemoryRouter>,
    )

    expect(screen.getByRole('button', { name: 'Recarregar' }).getAttribute('type')).toBe('button')
    expect(screen.getByRole('link', { name: 'Agendar' }).getAttribute('href')).toBe('/agendar')
    const external = screen.getByRole('link', { name: /Mapa/ })
    expect(external.getAttribute('target')).toBe('_blank')
    expect(external.getAttribute('rel')).toBe('noopener noreferrer')
    expect(external.textContent).toContain('(abre em nova aba)')
  })

  it('usa a variante pedida, com "outline" por padrão', async () => {
    const Button = await loadButton()
    render(
      <>
        <Button>Padrão</Button>
        <Button variant="solid">Principal</Button>
      </>,
    )

    expect(screen.getByRole('button', { name: 'Padrão' }).className).toBe('button button--outline')
    expect(screen.getByRole('button', { name: 'Principal' }).className).toBe('button button--solid')
  })

  it('repassa o ref ao elemento renderizado', async () => {
    const Button = await loadButton()
    const ref = createRef()
    render(<Button ref={ref}>Enviar</Button>)

    expect(ref.current).toBe(screen.getByRole('button', { name: 'Enviar' }))
  })

  it('liga o brilho só com o botão na tela', async () => {
    const observer = stubObserver()
    const Button = await loadButton()
    render(<Button>Enviar</Button>)
    const button = screen.getByRole('button', { name: 'Enviar' })

    expect(observer.observed.has(button)).toBe(true)
    expect(button.dataset.shine).toBeUndefined()

    observer.notify([{ target: button, isIntersecting: true }])
    expect(button.dataset.shine).toBe('on')

    observer.notify([{ target: button, isIntersecting: false }])
    expect(button.dataset.shine).toBe('off')
  })

  it('para de vigiar o botão ao desmontar', async () => {
    const observer = stubObserver()
    const Button = await loadButton()
    const ref = createRef()
    const { unmount } = render(<Button ref={ref}>Enviar</Button>)
    const button = screen.getByRole('button', { name: 'Enviar' })

    unmount()

    expect(observer.observed.has(button)).toBe(false)
    expect(ref.current).toBeNull()
  })

  it('sem IntersectionObserver, o brilho fica ligado', async () => {
    vi.stubGlobal('IntersectionObserver', undefined)
    const Button = await loadButton()
    render(<Button>Enviar</Button>)

    expect(screen.getByRole('button', { name: 'Enviar' }).dataset.shine).toBe('on')
  })
})
