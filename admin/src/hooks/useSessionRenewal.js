import { useEffect } from 'react'
import { renewSession } from '../services/anamnesisApi.js'

export const RENEW_EVERY_MS = 5 * 60_000

/**
 * Mantém a sessão viva enquanto a pessoa DIGITA (docs/painel-administrativo.md, 17.5): a cada evento
 * `input` real (uma tecla num campo, uma opção marcada), no máximo uma chamada a cada 5 minutos. Sem
 * digitação, nada é chamado, e o corte por inatividade da sessão continua valendo: digitar é presença,
 * que é o que esse corte protege. Se a chamada falhar, a próxima digitação tenta de novo.
 */
export function useSessionRenewal(enabled = true) {
  useEffect(() => {
    if (!enabled) {
      return undefined
    }

    let lastRenewal = null
    let inFlight = false

    function onInput() {
      const due = lastRenewal === null || Date.now() - lastRenewal >= RENEW_EVERY_MS

      if (!due || inFlight) {
        return
      }

      inFlight = true
      renewSession().then(
        () => {
          lastRenewal = Date.now()
          inFlight = false
        },
        () => {
          // Falha de rede ou limite: a próxima digitação tenta de novo. Sessão vencida (401) a casca já trata.
          lastRenewal = null
          inFlight = false
        },
      )
    }

    document.addEventListener('input', onInput, true)

    return () => document.removeEventListener('input', onInput, true)
  }, [enabled])
}
