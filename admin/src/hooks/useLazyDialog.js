import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'

/**
 * Diálogo cujo pacote é baixado sob demanda, com abertura imperativa (em vez de `lazy` + `Suspense`):
 * - `load()` baixa o pacote e devolve `true` quando ele chegou (o componente fica em `Dialog` e o estado
 *   volta a "idle" na mesma renderização, para o botão que ficou ocupado ser reabilitado antes de o
 *   chamador devolver o foco a ele e abrir o diálogo) ou `false` se falhou (`status` fica "failed") ou se
 *   a tela já saiu. `status`: "idle", "loading" ou "failed". Chamar `load()` de novo é a nova tentativa:
 *   `loader` refaz o `import()`.
 * - `preload()` só começa o download (ponteiro ou foco sobre o botão). Se falhar, nada é dito aqui: a falha
 *   é tratada de verdade na abertura, onde a pessoa vê o aviso e pode tentar de novo.
 * `loader()` devolve o módulo; `pick(módulo)` escolhe o componente. Os dois devem ser estáveis (de módulo).
 */
export function useLazyDialog(loader, pick) {
  const [Dialog, setDialog] = useState(null)
  const [status, setStatus] = useState('idle')
  const mounted = useRef(true)

  useEffect(() => {
    mounted.current = true

    return () => {
      mounted.current = false
    }
  }, [])

  const load = useCallback(async () => {
    setStatus('loading')

    try {
      const module = await loader()

      if (!mounted.current) {
        return false
      }

      flushSync(() => {
        setDialog(() => pick(module))
        setStatus('idle')
      })

      return true
    } catch {
      if (mounted.current) {
        setStatus('failed')
      }

      return false
    }
  }, [loader, pick])

  const preload = useCallback(() => {
    // A falha do download antecipado não é mostrada: a abertura tenta de novo e avisa se falhar outra vez.
    loader().catch(() => {})
  }, [loader])

  return { Dialog, status, load, preload }
}
