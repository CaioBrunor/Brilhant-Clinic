import { accountContent } from '../../content/account.js'
import { useStaffAuth } from '../../contexts/useStaffAuth.js'
import { describeReauthError } from '../../utils/reauthErrors.js'
import { Notice } from '../Notice/Notice.jsx'

/**
 * Erro de uma ação que pede o código do app. Para a recepção, quando o código é recusado,
 * lembra que quem perdeu o app pede à proprietária para redefinir o acesso (não há outro caminho).
 */
export function ReauthError({ error }) {
  const { staff } = useStaffAuth()
  const { message, lostApp } = describeReauthError(error)

  return (
    <Notice tone="error">
      <p>{message}</p>
      {lostApp && staff.role === 'RECEPTION' && <p>{accountContent.errors.reauthHelpReception}</p>}
    </Notice>
  )
}
