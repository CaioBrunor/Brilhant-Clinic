import { useEffect, useEffectEvent, useRef, useState } from 'react'

export const IDLE_MS = 10 * 60_000
export const WARN_MS = 8 * 60_000
// Aba em segundo plano por tanto tempo: a ficha fecha ao voltar, mesmo que o navegador tenha congelado a aba.
export const HIDDEN_MS = 5 * 60_000

const ACTIVITY_EVENTS = ['keydown', 'pointerdown', 'touchstart', 'wheel', 'input']

/**
 * Fecha uma tela de dado de saúde sem uso (docs/painel-administrativo.md, 17.5): depois de 10 min sem
 * interação (teclado, ponteiro ou toque) chama `onExpire`, com `warning` ligado a partir dos 8 min. Uma
 * aba que ficou 5 min em segundo plano expira ao voltar. A conta é pelo relógio (`Date.now`) e não só por
 * um temporizador, para o prazo valer quando o navegador congela a aba. Só a interação reinicia a
 * contagem: nada na tela, nem chamada à API, a prolonga. `keepOpen()` (o botão "Continuar") também conta.
 */
export function useIdleExpiry(onExpire) {
  const [warning, setWarning] = useState(false)
  const lastActivity = useRef(0)
  const expire = useEffectEvent(onExpire)

  useEffect(() => {
    let hiddenSince = null

    // Abrir a tela conta como interação.
    lastActivity.current = Date.now()

    const check = () => {
      const idle = Date.now() - lastActivity.current

      if (idle >= IDLE_MS) {
        expire()
      } else {
        setWarning(idle >= WARN_MS)
      }
    }
    const touch = () => {
      lastActivity.current = Date.now()
      setWarning(false)
    }
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        hiddenSince = Date.now()
      } else if (hiddenSince !== null && Date.now() - hiddenSince >= HIDDEN_MS) {
        expire()
      } else {
        hiddenSince = null
        check()
      }
    }

    const timer = setInterval(check, 1000)
    ACTIVITY_EVENTS.forEach((name) => document.addEventListener(name, touch, { passive: true, capture: true }))
    document.addEventListener('visibilitychange', onVisibility)

    return () => {
      clearInterval(timer)
      ACTIVITY_EVENTS.forEach((name) => document.removeEventListener(name, touch, { capture: true }))
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return {
    warning,
    keepOpen: () => {
      lastActivity.current = Date.now()
      setWarning(false)
    },
  }
}
