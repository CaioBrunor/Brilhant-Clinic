import { LogOut } from 'lucide-react'
import { Button } from '../../components/Button/Button.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { PasswordChangeForm } from '../../components/PasswordChangeForm/PasswordChangeForm.jsx'
import { ProfilePhotoForm } from '../../components/ProfilePhotoForm/ProfilePhotoForm.jsx'
import { RecoveryCodesForm } from '../../components/RecoveryCodesForm/RecoveryCodesForm.jsx'
import { SessionsForm } from '../../components/SessionsForm/SessionsForm.jsx'
import { accountContent } from '../../content/account.js'
import { appContent } from '../../content/app.js'
import { useStaffAuth } from '../../contexts/useStaffAuth.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { useSignOut } from '../../hooks/useSignOut.js'
import { formatDateTime } from '../../utils/clinicDate.js'
import './AccountPage.css'

const content = accountContent

/**
 * Minha conta (docs/design-painel-administrativo.md, 7.14, 15 e 16): os dados de quem está na sessão, a
 * foto de perfil e três ações que pedem o código do app (trocar a senha, gerar códigos de recuperação, encerrar
 * as outras sessões). Quem entrou com um código de recuperação não as faz: o servidor só aceita
 * o código do app, então os botões ficam desabilitados e a tela explica.
 */
export function AccountPage() {
  const { staff, signedInWithRecoveryCode } = useStaffAuth()
  const online = useOnlineStatus()
  const { signOut, signingOut, failed: signOutFailed } = useSignOut()
  const disabled = !online || signedInWithRecoveryCode

  return (
    <div className="account-page">
      <PageHeading>{content.pageTitle}</PageHeading>

      <dl className="account-page__details">
        <div>
          <dt>{content.fields.name}</dt>
          <dd>{staff.name}</dd>
        </div>
        <div>
          <dt>{content.fields.email}</dt>
          <dd>{staff.email}</dd>
        </div>
        <div>
          <dt>{content.fields.role}</dt>
          <dd>{appContent.roles[staff.role]}</dd>
        </div>
        <div>
          <dt>{content.fields.lastAccess}</dt>
          <dd>{staff.lastLoginAt ? formatDateTime(staff.lastLoginAt) : content.fields.never}</dd>
        </div>
      </dl>

      {signedInWithRecoveryCode && <Notice tone="info">{content.recoveryUsed}</Notice>}

      <div className="account-page__cards card-grid">
        <ProfilePhotoForm />
        <PasswordChangeForm disabled={disabled} />
        <RecoveryCodesForm disabled={disabled} />
        <SessionsForm disabled={disabled} />
      </div>

      {signOutFailed && <Notice tone="error">{appContent.leaving.failed}</Notice>}
      <Button icon={LogOut} busy={signingOut} busyLabel={content.signingOut} onClick={signOut}>
        {content.signOut}
      </Button>
    </div>
  )
}
