import { Link } from 'react-router'
import { welcomeContent } from '../../content/auth.js'
import { routes } from '../../content/navigation.js'
import { useStaffAuth } from '../../contexts/useStaffAuth.js'
import { formatDateTime } from '../../utils/clinicDate.js'
import { Notice } from '../Notice/Notice.jsx'
import './WelcomeNotice.css'

/**
 * Aviso no topo da primeira tela depois de entrar (docs/painel-administrativo.md, 9.2 e 11.3):
 * o acesso anterior e as entradas recusadas desde então (para quem notar uma tentativa que não
 * foi dela) e, se um código de recuperação foi usado, quantos restam. Fica até ser fechado.
 */
export function WelcomeNotice() {
  const { welcome, dismissWelcome } = useStaffAuth()

  if (!welcome) {
    return null
  }

  const { previousLoginAt, failedLoginsSinceLastLogin, usedRecoveryCode, recoveryCodesRemaining } = welcome
  const hasRecoveryCount = typeof recoveryCodesRemaining === 'number'
  const showAccess = previousLoginAt || failedLoginsSinceLastLogin > 0

  return (
    <div className="welcome-notice">
      {showAccess && (
        <Notice tone={failedLoginsSinceLastLogin > 0 ? 'warning' : 'info'} onClose={dismissWelcome}>
          {previousLoginAt && <p>{welcomeContent.lastAccess(formatDateTime(previousLoginAt))}</p>}
          {failedLoginsSinceLastLogin > 0 && (
            <p>{welcomeContent.refusedAttempts(failedLoginsSinceLastLogin)}</p>
          )}
        </Notice>
      )}
      {usedRecoveryCode && (
        <Notice tone="warning" onClose={showAccess ? undefined : dismissWelcome}>
          <p>
            {hasRecoveryCount
              ? welcomeContent.recoveryLeft(recoveryCodesRemaining)
              : welcomeContent.recoveryUsed}{' '}
            <Link className="welcome-notice__link" to={routes.account}>
              {welcomeContent.accountLink}
            </Link>
          </p>
        </Notice>
      )}
    </div>
  )
}
