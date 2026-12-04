import { createContext } from 'react'

/** Contador de pendências. Fora do provider, o valor padrão é "sem pendências" (telas públicas). */
export const PendingCountContext = createContext({ count: 0, announcement: '', refresh: async () => {} })
