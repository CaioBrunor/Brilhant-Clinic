/*
 * Tema claro e escuro (docs/design-painel-administrativo.md, 17.2). O estado vive no atributo
 * `data-theme` do <html>: public/tema.js o define antes do React e as funções daqui o trocam.
 * A escolha fica em localStorage só como preferência visual (não é dado pessoal nem token) e
 * nunca vai para o servidor.
 */
export const THEME_KEY = 'brilhant-painel-tema'
// Mesmas cores de public/tema.js (um teste confere): o claro é o do manifesto, o escuro é o espresso-900.
export const THEME_COLORS = { light: '#D6C092', dark: '#1A120B' }

const CHANGE_EVENT = 'brilhant-painel-tema'
const FADE_MS = 450
const DARK_QUERY = '(prefers-color-scheme: dark)'
const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

let fadeTimer = null
// Escolha desta visita quando o localStorage não grava: sem ela, o `followSystem` desfaria a troca.
let memoryChoice = null

const isTheme = (value) => value === 'light' || value === 'dark'
const matches = (query) => typeof window.matchMedia === 'function' && window.matchMedia(query).matches

/** Tema aplicado agora. Sem o atributo (o script de abertura não rodou), o claro. */
export function getTheme() {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

/** Escolha guardada neste aparelho, ou null (sem escolha, ou sem localStorage). */
export function readStoredTheme() {
  try {
    const stored = window.localStorage.getItem(THEME_KEY)

    return isTheme(stored) ? stored : null
  } catch {
    return null
  }
}

/** Devolve se a escolha foi gravada; sem localStorage ela vale só nesta visita. */
function storeTheme(theme) {
  try {
    window.localStorage.setItem(THEME_KEY, theme)

    return true
  } catch {
    return false
  }
}

function applyTheme(theme) {
  const root = document.documentElement
  root.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
  window.dispatchEvent(new Event(CHANGE_EVENT))
}

/** Troca o tema, grava a escolha e, se o movimento é permitido, suaviza as cores por 450 ms. */
export function setTheme(theme) {
  if (!isTheme(theme)) {
    return
  }

  const root = document.documentElement
  memoryChoice = storeTheme(theme) ? null : theme
  clearTimeout(fadeTimer)

  if (matches(REDUCED_MOTION_QUERY)) {
    root.removeAttribute('data-theme-fading')
  } else {
    root.setAttribute('data-theme-fading', '')
    fadeTimer = setTimeout(() => root.removeAttribute('data-theme-fading'), FADE_MS)
  }

  applyTheme(theme)
}

/** Sem escolha guardada, o painel acompanha o aparelho. Devolve a função que para de ouvir. */
export function followSystem() {
  if (typeof window.matchMedia !== 'function') {
    return () => {}
  }

  const list = window.matchMedia(DARK_QUERY)
  const onChange = () => {
    if (readStoredTheme() === null && memoryChoice === null) {
      applyTheme(list.matches ? 'dark' : 'light')
    }
  }
  list.addEventListener('change', onChange)

  return () => list.removeEventListener('change', onChange)
}

export function subscribeTheme(onChange) {
  window.addEventListener(CHANGE_EVENT, onChange)

  return () => window.removeEventListener(CHANGE_EVENT, onChange)
}
