import { useEffect, useState } from 'react'

/** O valor só muda depois de `delay` ms sem mudar (a prévia lida por leitor de tela não repete a cada tecla). */
export function useDebouncedValue(value, delay = 400) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)

    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}
