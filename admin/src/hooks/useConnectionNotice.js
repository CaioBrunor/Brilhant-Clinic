import { useEffect, useState } from 'react'
import { useOnlineStatus } from './useOnlineStatus.js'

/**
 * Qual aviso de conexão exibir: `'offline'` enquanto não há rede, `'restored'`
 * por alguns segundos depois que ela volta, ou `null` quando não há o que dizer.
 */
export function useConnectionNotice({ restoredDuration = 6000 } = {}) {
  const online = useOnlineStatus()
  const [previousOnline, setPreviousOnline] = useState(online)
  const [restored, setRestored] = useState(false)

  // Ajuste de estado durante a renderização (padrão recomendado pelo React):
  // a conexão voltou quando passa de offline para online.
  if (online !== previousOnline) {
    setPreviousOnline(online)
    setRestored(online)
  }

  useEffect(() => {
    if (!restored) {
      return undefined
    }

    const timer = setTimeout(() => setRestored(false), restoredDuration)

    return () => clearTimeout(timer)
  }, [restored, restoredDuration])

  if (!online) {
    return 'offline'
  }

  return restored ? 'restored' : null
}
