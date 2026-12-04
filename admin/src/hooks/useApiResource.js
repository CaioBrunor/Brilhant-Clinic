import { useEffect, useEffectEvent, useState } from 'react'

const LOADING = { status: 'loading', data: null, error: null }

/**
 * Carrega um dado da API. `loader(signal)` devolve a promessa; `requestKey` (texto) identifica o
 * pedido: quando ela muda, o dado anterior é descartado, a chamada anterior é cancelada e o estado
 * volta a "loading" na mesma renderização, sem mostrar dado de outro pedido. `requestKey` null não
 * carrega nada. `reload()` repete o pedido. O 401 (sessão encerrada) é tratado pelo apiClient.
 * Devolve { status: 'loading' | 'ready' | 'error', data, error, reload }.
 */
export function useApiResource(loader, requestKey) {
  const [reloadCount, setReloadCount] = useState(0)
  const [result, setResult] = useState({ key: null, ...LOADING })
  const key = requestKey === null ? null : `${requestKey}#${reloadCount}`
  const load = useEffectEvent(loader)

  useEffect(() => {
    if (key === null) {
      return undefined
    }

    const controller = new AbortController()

    load(controller.signal).then(
      (data) => setResult({ key, status: 'ready', data, error: null }),
      (error) => {
        if (error.name !== 'AbortError') {
          setResult({ key, status: 'error', data: null, error })
        }
      },
    )

    return () => controller.abort()
  }, [key])

  const current = result.key === key ? result : LOADING

  return {
    status: current.status,
    data: current.data,
    error: current.error,
    reload: () => setReloadCount((count) => count + 1),
  }
}
