import { createContext } from 'react'

/** Contexto da sessão da equipe. O valor vem do StaffAuthProvider; use o hook useStaffAuth. */
export const StaffAuthContext = createContext(null)
