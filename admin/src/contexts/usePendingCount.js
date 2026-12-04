import { useContext } from 'react'
import { PendingCountContext } from './pendingCountContext.js'

/**
 * Contador de pendências da pessoa na sessão: `count` (a soma conforme o perfil), `announcement`
 * (o texto para a região `aria-live`, só quando o número aumenta) e `refresh()`, que atualiza na
 * hora (depois de confirmar um pedido, por exemplo).
 */
export function usePendingCount() {
  return useContext(PendingCountContext)
}
