import { useEffect, useEffectEvent, useState } from 'react'

const LOADING = { status: 'loading', data: null, error: null, refreshing: false }

/**
 * Carrega um dado da API. `loader(signal)` devolve a promessa; `requestKey` (texto) identifica o
 * pedido: quando ela muda, o dado anterior é descartado, a chamada anterior é cancelada e o estado
 * volta a "loading" na mesma renderização, sem mostrar dado de outro pedido. `requestKey` null não
 * carrega nada. O 401 (sessão encerrada) é tratado pelo apiClient.
 *
 * `reload()` repete o MESMO pedido e, se já havia dado, o mantém na tela: o estado continua "ready",
 * com o dado anterior e `refreshing: true`, até a resposta chegar (sucesso troca o dado; erro vai para
 * "error"). Assim a tela não troca a lista por um esqueleto e o botão que o teclado usou não some do
 * documento (o foco não cai no <body>). Sem dado (primeira carga ou erro), recarregar volta a "loading".
 * Devolve { status: 'loading' | 'ready' | 'error', data, error, refreshing, reload }.
 */
export function useApiResource(loader, requestKey) {
  const [reloadCount, setReloadCount] = useState(0)
  const [result, setResult] = useState({ key: null, requestKey: null, ...LOADING })
  const key = requestKey === null ? null : `${requestKey}#${reloadCount}`
  const load = useEffectEvent(loader)

  useEffect(() => {
    if (key === null) {
      return undefined
    }

    const controller = new AbortController()

    load(controller.signal).then(
      (data) => setResult({ key, requestKey, status: 'ready', data, error: null, refreshing: false }),
      (error) => {
        if (error.name !== 'AbortError') {
          setResult({ key, requestKey, status: 'error', data: null, error, refreshing: false })
        }
      },
    )

    return () => controller.abort()
  }, [key, requestKey])

  // Mesmo pedido com uma recarga em andamento: o dado já carregado fica. Outro pedido: nunca.
  let current = LOADING

  if (result.key === key) {
    current = result
  } else if (result.requestKey === requestKey && result.status === 'ready') {
    current = { ...result, refreshing: true }
  }

  return {
    status: current.status,
    data: current.data,
    error: current.error,
    refreshing: current.refreshing,
    reload: () => setReloadCount((count) => count + 1),
  }
}
