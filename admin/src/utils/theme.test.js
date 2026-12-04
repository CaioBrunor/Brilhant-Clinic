// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { URL as NodeURL } from 'node:url'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { THEME_COLORS, THEME_KEY, followSystem, getTheme, readStoredTheme, setTheme } from './theme.js'

const temaScript = readFileSync(new NodeURL('../../public/tema.js', import.meta.url), 'utf8')

/** matchMedia de mentira: `dark` e `reduce` dizem o que o aparelho prefere; `change` avisa os ouvintes. */
function stubMatchMedia({ dark = false, reduce = false } = {}) {
  const state = { dark, listeners: new Set() }
  vi.stubGlobal('matchMedia', (query) => ({
    get matches() {
      if (query.includes('prefers-color-scheme')) {
        return state.dark
      }
      return query.includes('prefers-reduced-motion') ? reduce : false
    },
    addEventListener: (_type, listener) => state.listeners.add(listener),
    removeEventListener: (_type, listener) => state.listeners.delete(listener),
  }))

  return {
    state,
    change(next) {
      state.dark = next
      state.listeners.forEach((listener) => listener())
    },
  }
}

function runTemaScript() {
  new Function(temaScript)()
}

function addThemeColorMeta() {
  const meta = document.createElement('meta')
  meta.name = 'theme-color'
  meta.content = THEME_COLORS.light
  document.head.append(meta)

  return meta
}

beforeEach(() => {
  // Limpa a escolha em memória que um teste com localStorage quebrado deixou: gravar com sucesso a zera.
  stubMatchMedia({ reduce: true })
  setTheme('light')
  localStorage.clear()
  document.documentElement.removeAttribute('data-theme')
  document.documentElement.removeAttribute('data-theme-fading')
  document.head.innerHTML = ''
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('public/tema.js (aplicado antes do React)', () => {
  it('na primeira visita segue o aparelho: escuro quando ele prefere escuro', () => {
    stubMatchMedia({ dark: true })
    const meta = addThemeColorMeta()

    runTemaScript()

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(meta.content).toBe(THEME_COLORS.dark)
  })

  it('na primeira visita sem preferência declarada, usa o claro', () => {
    stubMatchMedia({ dark: false })
    const meta = addThemeColorMeta()

    runTemaScript()

    expect(document.documentElement.dataset.theme).toBe('light')
    expect(meta.content).toBe(THEME_COLORS.light)
  })

  it('a escolha guardada vence a preferência do aparelho', () => {
    stubMatchMedia({ dark: true })
    localStorage.setItem(THEME_KEY, 'light')

    runTemaScript()

    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('ignora um valor guardado que não seja um tema', () => {
    stubMatchMedia({ dark: true })
    localStorage.setItem(THEME_KEY, 'azul')

    runTemaScript()

    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('sem localStorage (modo privado antigo), não dá erro e segue o aparelho', () => {
    stubMatchMedia({ dark: true })
    vi.stubGlobal('localStorage', {
      getItem() {
        throw new Error('bloqueado')
      },
    })

    expect(runTemaScript).not.toThrow()
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('sem matchMedia, usa o claro', () => {
    vi.stubGlobal('matchMedia', undefined)

    runTemaScript()

    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('usa a mesma chave e as mesmas cores de src/utils/theme.js', () => {
    expect(temaScript).toContain(`'${THEME_KEY}'`)
    expect(temaScript).toContain(`'${THEME_COLORS.dark}'`)
    expect(temaScript).toContain(`'${THEME_COLORS.light}'`)
  })
})

describe('getTheme e readStoredTheme', () => {
  it('lê o atributo do <html>; sem atributo, é o claro', () => {
    expect(getTheme()).toBe('light')

    document.documentElement.dataset.theme = 'dark'

    expect(getTheme()).toBe('dark')
  })

  it('lê só valores válidos e não quebra sem localStorage', () => {
    expect(readStoredTheme()).toBeNull()

    localStorage.setItem(THEME_KEY, 'dark')
    expect(readStoredTheme()).toBe('dark')

    localStorage.setItem(THEME_KEY, 'xyz')
    expect(readStoredTheme()).toBeNull()

    vi.stubGlobal('localStorage', {
      getItem() {
        throw new Error('bloqueado')
      },
    })
    expect(readStoredTheme()).toBeNull()
  })
})

describe('setTheme', () => {
  it('grava a escolha, troca o atributo e a meta theme-color', () => {
    stubMatchMedia()
    const meta = addThemeColorMeta()

    setTheme('dark')

    expect(localStorage.getItem(THEME_KEY)).toBe('dark')
    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(meta.content).toBe(THEME_COLORS.dark)

    setTheme('light')

    expect(localStorage.getItem(THEME_KEY)).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(meta.content).toBe(THEME_COLORS.light)
  })

  it('avisa quem acompanha o tema', () => {
    stubMatchMedia()
    const listener = vi.fn()
    window.addEventListener('brilhant-painel-tema', listener)

    setTheme('dark')

    expect(listener).toHaveBeenCalledTimes(1)
    window.removeEventListener('brilhant-painel-tema', listener)
  })

  it('liga data-theme-fading por 450 ms quando o movimento é permitido', () => {
    vi.useFakeTimers()
    stubMatchMedia({ reduce: false })

    setTheme('dark')
    expect(document.documentElement.hasAttribute('data-theme-fading')).toBe(true)

    vi.advanceTimersByTime(449)
    expect(document.documentElement.hasAttribute('data-theme-fading')).toBe(true)

    vi.advanceTimersByTime(1)
    expect(document.documentElement.hasAttribute('data-theme-fading')).toBe(false)
  })

  it('com movimento reduzido, troca na hora, sem a transição', () => {
    stubMatchMedia({ reduce: true })

    setTheme('dark')

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(document.documentElement.hasAttribute('data-theme-fading')).toBe(false)
  })

  it('sem localStorage, o tema ainda troca nesta visita', () => {
    stubMatchMedia()
    vi.stubGlobal('localStorage', {
      setItem() {
        throw new Error('cheio')
      },
    })

    expect(() => setTheme('dark')).not.toThrow()
    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('recusa um valor que não é tema', () => {
    stubMatchMedia()

    setTheme('azul')

    expect(document.documentElement.hasAttribute('data-theme')).toBe(false)
    expect(localStorage.getItem(THEME_KEY)).toBeNull()
  })
})

describe('followSystem', () => {
  it('sem escolha guardada, acompanha a mudança do aparelho sem gravar nada', () => {
    const media = stubMatchMedia({ dark: false })
    document.documentElement.dataset.theme = 'light'
    const stop = followSystem()

    media.change(true)

    expect(document.documentElement.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_KEY)).toBeNull()

    stop()
    expect(media.state.listeners.size).toBe(0)
  })

  it('com escolha guardada, ignora o aparelho', () => {
    const media = stubMatchMedia({ dark: false })
    localStorage.setItem(THEME_KEY, 'light')
    document.documentElement.dataset.theme = 'light'
    followSystem()

    media.change(true)

    expect(document.documentElement.dataset.theme).toBe('light')
  })

  it('sem matchMedia, não faz nada', () => {
    vi.stubGlobal('matchMedia', undefined)

    expect(followSystem()).toBeTypeOf('function')
  })

  it('se o localStorage não grava, a escolha desta visita vale em memória e o aparelho não a desfaz', () => {
    const media = stubMatchMedia({ dark: false })
    const broken = {
      getItem: () => null,
      setItem() {
        throw new Error('cheio')
      },
    }
    vi.stubGlobal('localStorage', broken)
    document.documentElement.dataset.theme = 'light'
    followSystem()

    setTheme('dark')
    media.change(false)
    media.change(true)
    media.change(false)

    expect(document.documentElement.dataset.theme).toBe('dark')
  })

  it('com o localStorage funcionando, a memória não interfere: o aparelho volta a mandar sem escolha guardada', () => {
    const media = stubMatchMedia({ dark: false })
    setTheme('dark')
    localStorage.clear()
    document.documentElement.dataset.theme = 'dark'
    followSystem()

    media.change(false)

    expect(document.documentElement.dataset.theme).toBe('light')
  })
})
