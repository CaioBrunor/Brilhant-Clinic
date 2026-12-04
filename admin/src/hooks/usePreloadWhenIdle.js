import { useEffect } from 'react'

// Carregadores já iniciados, para o pacote ser pedido uma só vez por visita (e não a cada tela ou troca de mês).
const started = new Set()

const connection = () => (typeof navigator === 'undefined' ? undefined : navigator.connection)

/**
 * Baixa pacotes que a tela vai provavelmente usar, no tempo ocioso do navegador (`requestIdleCallback`; sem
 * ele, um `setTimeout`), para o primeiro clique não esperar o download (docs/desempenho-painel.md, seção
 * "Depois da pele vidro"). Só começa quando `ready` (a tela já está pronta: nunca disputa rede com o que
 * ela mostra) e `enabled` (só quem pode usar o pacote: a recepção não baixa o de dinheiro). Não faz nada
 * com a economia de dados ligada (`navigator.connection.saveData`). Cada `loader` roda uma vez só. Falhas
 * são ignoradas aqui: a abertura do diálogo tenta de novo e avisa. `loaders` deve ser estável (de módulo).
 */
export function usePreloadWhenIdle(loaders, { enabled, ready }) {
  useEffect(() => {
    if (!enabled || !ready || connection()?.saveData) {
      return undefined
    }

    const run = () => {
      for (const loader of loaders) {
        if (!started.has(loader)) {
          started.add(loader)
          // A falha do download antecipado não é mostrada: a abertura tenta de novo e avisa se falhar outra vez.
          loader().catch(() => {})
        }
      }
    }

    if (typeof requestIdleCallback === 'function') {
      const handle = requestIdleCallback(run, { timeout: 4000 })

      return () => cancelIdleCallback(handle)
    }

    const timer = setTimeout(run, 1500)

    return () => clearTimeout(timer)
  }, [enabled, ready, loaders])
}

/** Esquece o que já foi baixado (só os testes usam, para cada teste começar do zero). */
export function resetPreloaded() {
  started.clear()
}
