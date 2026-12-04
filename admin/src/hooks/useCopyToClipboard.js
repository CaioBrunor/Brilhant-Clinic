import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Copia um texto para a área de transferência. `status`: 'idle', 'copied' ou 'failed'
 * (sem suporte ou sem permissão do navegador: a tela manda copiar à mão). Com `resetAfter` (em
 * milissegundos), o resultado some sozinho e o status volta a 'idle'; sem ele, o resultado fica.
 */
export function useCopyToClipboard({ resetAfter } = {}) {
  const [status, setStatus] = useState('idle')
  const timer = useRef(null)

  useEffect(() => () => clearTimeout(timer.current), [])

  const copy = useCallback(
    async (text) => {
      let result = 'copied'

      try {
        await navigator.clipboard.writeText(text)
      } catch {
        result = 'failed'
      }

      setStatus(result)
      clearTimeout(timer.current)

      if (resetAfter) {
        timer.current = setTimeout(() => setStatus('idle'), resetAfter)
      }
    },
    [resetAfter],
  )

  return { status, copy }
}
