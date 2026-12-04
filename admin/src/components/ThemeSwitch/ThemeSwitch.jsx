import { Moon, Sun } from 'lucide-react'
import { useState } from 'react'
import { themeContent } from '../../content/theme.js'
import { useMediaQuery } from '../../hooks/useMediaQuery.js'
import { useTheme } from '../../hooks/useTheme.js'
import './ThemeSwitch.css'

/**
 * Botão de tema claro e escuro (docs/design-painel-administrativo.md, 17.6): o `cinematic-theme-switcher`
 * em CSS puro, sem biblioteca de animação. É um interruptor (`role="switch"`) de nome fixo, "Tema escuro";
 * o estado é lido pelo `aria-checked` e mostrado pela posição do polegar e pelo ícone (Sol ou Lua).
 * As partículas só existem depois de uma troca e nunca com movimento reduzido.
 */
export function ThemeSwitch() {
  const { theme, setTheme } = useTheme()
  const reduceMotion = useMediaQuery('(prefers-reduced-motion: reduce)')
  // Conta as trocas: a chave nova reinicia as partículas a cada clique.
  const [swaps, setSwaps] = useState(0)
  const dark = theme === 'dark'
  const ThumbIcon = dark ? Moon : Sun

  function toggle() {
    setSwaps((count) => count + 1)
    setTheme(dark ? 'light' : 'dark')
  }

  return (
    <button type="button" role="switch" aria-checked={dark} aria-label={themeContent.label} className="theme-switch" onClick={toggle}>
      <span className="theme-switch__track" aria-hidden="true">
        <span className="theme-switch__groove" />
        <span className="theme-switch__sheen" />
        <span className="theme-switch__glow" />
        <span className="theme-switch__icons">
          <Sun className="theme-switch__rail-icon theme-switch__rail-icon--sun" strokeWidth={2} />
          <Moon className="theme-switch__rail-icon theme-switch__rail-icon--moon" strokeWidth={2} />
        </span>
        <span className="theme-switch__thumb">
          <span className="theme-switch__thumb-sheen" />
          {swaps > 0 && !reduceMotion && (
            <span key={swaps} className="theme-switch__burst">
              <span className="theme-switch__spark" />
              <span className="theme-switch__spark" />
              <span className="theme-switch__spark" />
            </span>
          )}
          <ThumbIcon className="theme-switch__thumb-icon" strokeWidth={2} />
        </span>
      </span>
    </button>
  )
}
