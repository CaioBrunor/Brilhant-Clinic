import { useContext } from 'react'
import { AuthContext } from './authContext.js'

/** Estado da sessão: `user`, `status` ('loading' | 'authenticated' | 'anonymous') e as ações
 * (login, logout, updateUser, que troca os dados do usuário depois de editar o perfil, e
 * expireSession, que encerra a sessão local quando a API responde 401 no meio do uso). */
export function useAuth() {
  const context = useContext(AuthContext)

  if (!context) {
    throw new Error('useAuth precisa estar dentro de um AuthProvider.')
  }

  return context
}
