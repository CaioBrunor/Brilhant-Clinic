import { useContext } from 'react'
import { StaffAuthContext } from './staffAuthContext.js'

/**
 * Sessão da equipe: `status` ('loading' | 'authenticated' | 'anonymous' | 'unavailable'),
 * `failure` (o erro da conferência quando 'unavailable', com `status` e `retryAfter`), `staff`, `permissions`, `welcome` (resumo da entrada, até ser dispensado),
 * `signedInWithRecoveryCode` e as ações: `login`, `logout`, `dismissWelcome` e `retry`.
 */
export function useStaffAuth() {
  const context = useContext(StaffAuthContext)

  if (!context) {
    throw new Error('useStaffAuth precisa estar dentro de um StaffAuthProvider.')
  }

  return context
}
