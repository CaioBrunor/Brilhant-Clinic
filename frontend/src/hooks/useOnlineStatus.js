import { useSyncExternalStore } from 'react'

function subscribe(onChange) {
  window.addEventListener('online', onChange)
  window.addEventListener('offline', onChange)

  return () => {
    window.removeEventListener('online', onChange)
    window.removeEventListener('offline', onChange)
  }
}

const getSnapshot = () => navigator.onLine

// Fora do navegador (renderização no servidor) não há como saber; assume conexão.
const getServerSnapshot = () => true

/**
 * Indica se o navegador acredita estar conectado. `navigator.onLine` só afirma
 * a falta de rede com certeza; estar "online" não garante que o servidor responde.
 */
export function useOnlineStatus() {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
