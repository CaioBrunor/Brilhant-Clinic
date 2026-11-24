import { createContext } from 'react'

/** Contexto da sessão. O valor vem do AuthProvider; use o hook useAuth para lê-lo. */
export const AuthContext = createContext(null)
