import { useSyncExternalStore } from 'react'
import { getTheme, setTheme, subscribeTheme } from '../utils/theme.js'

// Fora do navegador (renderização no servidor) não há atributo; assume o claro.
const getServerSnapshot = () => 'light'

/**
 * Tema atual e a função que o troca. O estado vive no atributo `data-theme` do <html>, não em
 * contexto: o botão da barra de topo e o das telas de entrada ficam sempre de acordo.
 */
export function useTheme() {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, getServerSnapshot)

  return { theme, setTheme }
}
