import { useState } from 'react'
import { useStaffAuth } from '../contexts/useStaffAuth.js'

/**
 * "Sair": pede ao servidor para encerrar a sessão. Só depois da confirmação a tela é
 * desmontada (ver StaffAuthProvider). Sem conexão, a sessão continua valendo: `failed` fica
 * true e a tela avisa, para a pessoa tentar de novo.
 */
export function useSignOut() {
  const { logout } = useStaffAuth()
  const [signingOut, setSigningOut] = useState(false)
  const [failed, setFailed] = useState(false)

  async function signOut() {
    setSigningOut(true)
    setFailed(false)

    try {
      await logout()
    } catch {
      setFailed(true)
      setSigningOut(false)
    }
  }

  return { signOut, signingOut, failed }
}
