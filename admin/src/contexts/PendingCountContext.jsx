import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { fetchPendingCount } from '../services/appointmentsApi.js'
import { hasPermission } from '../utils/permissions.js'
import { sumPending } from '../utils/pendingCount.js'
import { agendaContent } from '../content/agenda.js'
import { PendingCountContext } from './pendingCountContext.js'
import { useStaffAuth } from './useStaffAuth.js'

const POLL_INTERVAL_MS = 60_000

/**
 * Contador de pendências (docs/painel-administrativo.md, 5.4). Consulta ao abrir e a cada 60 s,
 * só com a aba visível (Page Visibility): ao voltar a ficar visível, atualiza na hora. A rota não
 * renova a sessão, então esta consulta automática não a mantém viva. Só roda para quem pode ver a
 * agenda. O anúncio para leitor de tela sai só quando o número AUMENTA, nunca na primeira leitura.
 * Se a API responde 429 (limite de requisições), não consulta de novo antes de passar o Retry-After (sem ele,
 * um ciclo): insistir só prolongaria o bloqueio da tela inteira, que divide o limite com esta consulta.
 */
export function PendingCountProvider({ children }) {
  const { staff, permissions } = useStaffAuth()
  const enabled = hasPermission(permissions, 'agenda.view')
  const role = staff.role
  const [count, setCount] = useState(0)
  const [announcement, setAnnouncement] = useState('')
  const previous = useRef(null)
  const blockedUntil = useRef(0)

  const refresh = useCallback(async () => {
    if (Date.now() < blockedUntil.current) {
      return
    }

    try {
      const next = sumPending(role, await fetchPendingCount())

      setCount(next)
      setAnnouncement(previous.current !== null && next > previous.current ? agendaContent.pending.announce(next) : '')
      previous.current = next
    } catch (error) {
      // Falha de rede ou do servidor: o número anterior continua na tela e o próximo ciclo tenta
      // de novo. (Sessão encerrada, 401, já é tratada pelo apiClient.) No 429, só depois da espera.
      if (error.status === 429) {
        blockedUntil.current = Date.now() + (error.retryAfter ?? POLL_INTERVAL_MS / 1000) * 1000
      }
    }
  }, [role])

  useEffect(() => {
    if (!enabled) {
      return undefined
    }

    const refreshIfVisible = () => {
      if (document.visibilityState === 'visible') {
        refresh()
      }
    }

    refreshIfVisible()
    const timer = setInterval(refreshIfVisible, POLL_INTERVAL_MS)
    document.addEventListener('visibilitychange', refreshIfVisible)

    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshIfVisible)
    }
  }, [enabled, refresh])

  const value = useMemo(() => ({ count, announcement, refresh }), [count, announcement, refresh])

  return <PendingCountContext value={value}>{children}</PendingCountContext>
}
