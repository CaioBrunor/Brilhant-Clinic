// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { THEME_KEY } from '../../utils/theme.js'
import { ThemeSwitch } from './ThemeSwitch.jsx'

/** matchMedia de mentira: só o movimento reduzido importa aqui. */
function stubReducedMotion(reduce) {
  vi.stubGlobal('matchMedia', (query) => ({
    matches: query.includes('prefers-reduced-motion') ? reduce : false,
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

beforeEach(() => {
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-theme-fading')
  stubReducedMotion(false)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const toggle = () => screen.getByRole('switch', { name: 'Tema escuro' })

describe('ThemeSwitch', () => {
  it('é um interruptor com nome fixo e estado em aria-checked: desligado no tema claro', () => {
    document.documentElement.dataset.theme = 'light'
    render(<ThemeSwitch />)

    expect(toggle().getAttribute('aria-checked')).toBe('false')
    expect(toggle().tagName).toBe('BUTTON')
    expect(toggle().getAttribute('type')).toBe('button')
  })

  it('ligado quando o tema aplicado é o escuro', () => {
    document.documentElement.dataset.theme = 'dark'
    render(<ThemeSwitch />)

    expect(toggle().getAttribute('aria-checked')).toBe('true')
  })

  it('ao clicar, troca o data-theme, grava a escolha e vira aria-checked', () => {
    document.documentElement.dataset.theme = 'light'
    render(<ThemeSwitch />)

    fireEvent.click(toggle())

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    expect(toggle().getAttribute('aria-checked')).toBe('true')

    fireEvent.click(toggle())

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(localStorage.getItem(THEME_KEY)).toBe('light')
    expect(toggle().getAttribute('aria-checked')).toBe('false')
  })

  it('o nome não muda com o estado e o foco continua no botão depois de trocar', () => {
    document.documentElement.dataset.theme = 'light'
    render(<ThemeSwitch />)
    toggle().focus()

    fireEvent.click(toggle())

    expect(screen.getByRole('switch', { name: 'Tema escuro' })).toBe(toggle())
    expect(document.activeElement).toBe(toggle())
  })

  it('acompanha uma troca de tema feita de fora (o aparelho mudou)', () => {
    document.documentElement.dataset.theme = 'light'
    render(<ThemeSwitch />)

    act(() => {
      document.documentElement.dataset.theme = 'dark'
      window.dispatchEvent(new Event('brilhant-painel-tema'))
    })

    expect(toggle().getAttribute('aria-checked')).toBe('true')
  })

  it('o Sol e a Lua são decorativos: nada além do botão chega ao leitor de tela', () => {
    document.documentElement.dataset.theme = 'light'
    const { container } = render(<ThemeSwitch />)

    expect(container.querySelector('.theme-switch__track').getAttribute('aria-hidden')).toBe('true')
  })

  it('não há partículas na primeira pintura, só depois da primeira troca', () => {
    document.documentElement.dataset.theme = 'light'
    const { container } = render(<ThemeSwitch />)
    expect(container.querySelector('.theme-switch__burst')).toBeNull()

    fireEvent.click(toggle())

    const burst = container.querySelector('.theme-switch__burst')
    expect(burst).not.toBeNull()
    expect(burst.querySelectorAll('.theme-switch__spark')).toHaveLength(3)
  })

  it('cada troca reinicia as partículas (outra chave)', () => {
    document.documentElement.dataset.theme = 'light'
    const { container } = render(<ThemeSwitch />)

    fireEvent.click(toggle())
    const first = container.querySelector('.theme-switch__burst')
    fireEvent.click(toggle())

    expect(container.querySelector('.theme-switch__burst')).not.toBe(first)
  })

  it('com movimento reduzido, não renderiza partículas e o tema troca na hora', () => {
    stubReducedMotion(true)
    document.documentElement.dataset.theme = 'light'
    const { container } = render(<ThemeSwitch />)

    fireEvent.click(toggle())

    expect(container.querySelector('.theme-switch__burst')).toBeNull()
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.hasAttribute('data-theme-fading')).toBe(false)
  })

  it('mostra o Sol no polegar no tema claro e a Lua no escuro', () => {
    document.documentElement.dataset.theme = 'light'
    const { container } = render(<ThemeSwitch />)
    expect(container.querySelector('.theme-switch__thumb .lucide-sun')).not.toBeNull()

    fireEvent.click(toggle())

    expect(container.querySelector('.theme-switch__thumb .lucide-moon')).not.toBeNull()
    expect(container.querySelector('.theme-switch__thumb .lucide-sun')).toBeNull()
  })
})
