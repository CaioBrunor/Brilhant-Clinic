import { zodResolver } from '@hookform/resolvers/zod'
import { Link2Off } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { AuthenticatorSetup } from '../../components/AuthenticatorSetup/AuthenticatorSetup.jsx'
import { AuthShell } from '../../components/AuthShell/AuthShell.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { CheckboxField } from '../../components/CheckboxField/CheckboxField.jsx'
import { CodeField } from '../../components/CodeField/CodeField.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { PasswordField } from '../../components/PasswordField/PasswordField.jsx'
import { RecoveryCodes } from '../../components/RecoveryCodes/RecoveryCodes.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { StepProgress } from '../../components/StepProgress/StepProgress.jsx'
import { setupContent } from '../../content/auth.js'
import { errorMessages } from '../../content/errors.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { useSetupInvite } from '../../hooks/useSetupInvite.js'
import { completeSetup } from '../../services/adminApi.js'
import { applyFieldErrors, describeRateLimit, hasOwnMessage } from '../../utils/apiErrors.js'
import { createSetupPasswordSchema, setupCodeSchema } from '../../utils/authSchemas.js'
import { loginUrl } from '../../utils/navigation.js'
import './FirstAccessPage.css'

const TOTAL_STEPS = 4
const PAGE_TITLE = setupContent.pageTitle

// O link do convite não serve mais (venceu, foi usado ou nunca existiu): substitui o fluxo todo.
function InvalidInvite() {
  return (
    <AuthShell pageTitle={PAGE_TITLE} wide>
      <Link2Off className="first-access__invalid-icon" aria-hidden="true" strokeWidth={1.5} />
      <PageHeading title={PAGE_TITLE}>{setupContent.invalid.title}</PageHeading>
      <p>{setupContent.invalid.text}</p>
    </AuthShell>
  )
}

function InviteStep({ invite, onNext }) {
  return (
    <>
      <PageHeading title={PAGE_TITLE}>{setupContent.invite.title}</PageHeading>
      <p>{setupContent.invite.text(invite.name, invite.email)}</p>
      <Button variant="primary" onClick={onNext}>
        {setupContent.invite.next}
      </Button>
    </>
  )
}

function PasswordStep({ invite, notice, onNext }) {
  const content = setupContent.password
  const schema = useMemo(() => createSetupPasswordSchema(invite), [invite])
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { password: '', confirm: '' } })

  return (
    <>
      <PageHeading title={PAGE_TITLE}>{content.title}</PageHeading>
      {notice && <Notice tone="error">{notice}</Notice>}
      <form className="auth-shell__form" noValidate onSubmit={handleSubmit(({ password }) => onNext(password))}>
        <div>
          <p className="first-access__rules-title">{content.rulesTitle}</p>
          <ul className="first-access__rules">
            {content.rules.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </div>
        <PasswordField
          label={content.passwordLabel}
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <PasswordField
          label={content.confirmLabel}
          autoComplete="new-password"
          error={errors.confirm?.message}
          {...register('confirm')}
        />
        <Button type="submit" variant="primary">
          {content.next}
        </Button>
      </form>
    </>
  )
}

function AuthenticatorStep({ invite, onBack, onComplete, onInvalidInvite, onPasswordRejected, token, password }) {
  const content = setupContent.authenticator
  const online = useOnlineStatus()
  const [formError, setFormError] = useState(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(setupCodeSchema), defaultValues: { code: '' } })

  async function onSubmit({ code }) {
    setFormError(null)

    try {
      onComplete(await completeSetup({ token, password, code }))
    } catch (error) {
      if (error.code === 'INVALID_SETUP_TOKEN') {
        onInvalidInvite()
      } else if (error.code === 'INVALID_TOTP_CODE') {
        setFormError(content.errors.invalidCode)
      } else if (error.code === 'VALIDATION_ERROR') {
        const details = Array.isArray(error.details) ? error.details : []

        if (details.some(({ field }) => field === 'password')) {
          onPasswordRejected(details.find(({ field }) => field === 'password').message)
        } else if (!applyFieldErrors(setError, details, ['code'])) {
          setFormError(errorMessages.unexpected)
        }
      } else if (error.status === 429) {
        setFormError(describeRateLimit(error))
      } else if (hasOwnMessage(error)) {
        setFormError(error.message)
      } else {
        setFormError(errorMessages.unexpected)
      }
    }
  }

  return (
    <>
      <PageHeading title={PAGE_TITLE}>{content.title}</PageHeading>
      <AuthenticatorSetup secret={invite.secret} otpauthUri={invite.otpauthUri} />
      <form className="auth-shell__form" noValidate onSubmit={handleSubmit(onSubmit)}>
        <CodeField
          label={content.codeLabel}
          hint={content.codeHint}
          error={errors.code?.message}
          {...register('code')}
        />
        {formError && <Notice tone="error">{formError}</Notice>}
        <div className="first-access__actions">
          <Button variant="primary" type="submit" busy={isSubmitting} busyLabel={content.submitting} disabled={!online}>
            {content.submit}
          </Button>
          <Button onClick={onBack} disabled={isSubmitting}>
            {content.back}
          </Button>
        </div>
      </form>
    </>
  )
}

function CodesStep({ codes }) {
  const content = setupContent.codes
  const navigate = useNavigate()
  const [saved, setSaved] = useState(false)

  return (
    <>
      <PageHeading title={PAGE_TITLE}>{content.title}</PageHeading>
      <RecoveryCodes codes={codes} warning={content.warning} />
      <CheckboxField label={content.confirmLabel} checked={saved} onChange={(event) => setSaved(event.target.checked)} />
      <Button variant="primary" disabled={!saved} onClick={() => navigate(loginUrl('primeiro-acesso'))}>
        {content.goToLogin}
      </Button>
    </>
  )
}

/**
 * Primeiro acesso (docs/design-painel-administrativo.md, 7.2): convite → senha → autenticador →
 * códigos de recuperação. Pública. Tudo (convite, senha, códigos) fica só em memória nesta tela
 * e some ao sair dela; não cria sessão (a pessoa entra pelo login normal).
 */
export function FirstAccessPage() {
  const invite = useSetupInvite()
  const [step, setStep] = useState(1)
  const [codes, setCodes] = useState(null)
  const [passwordNotice, setPasswordNotice] = useState(null)
  // A senha do passo 2 só viaja no último envio e só existe em memória, nesta tela.
  const [password, setPassword] = useState('')

  if (invite.status === 'invalid') {
    return <InvalidInvite />
  }

  if (invite.status === 'loading') {
    return (
      <AuthShell pageTitle={PAGE_TITLE} wide>
        <output className="first-access__loading">
          <span className="visually-hidden">{setupContent.loading}</span>
          <Skeleton size="long" />
          <Skeleton size="short" />
        </output>
      </AuthShell>
    )
  }

  if (invite.status === 'error') {
    return (
      <AuthShell pageTitle={PAGE_TITLE} wide>
        <Notice tone="error">{invite.error.message}</Notice>
        <Button variant="primary" onClick={invite.tryAgain}>
          {setupContent.retry}
        </Button>
      </AuthShell>
    )
  }

  return (
    <AuthShell pageTitle={PAGE_TITLE} wide>
      <StepProgress current={step} total={TOTAL_STEPS} />
      {step === 1 && <InviteStep invite={invite.invite} onNext={() => setStep(2)} />}
      {step === 2 && (
        <PasswordStep
          invite={invite.invite}
          notice={passwordNotice}
          onNext={(value) => {
            setPassword(value)
            setPasswordNotice(null)
            setStep(3)
          }}
        />
      )}
      {step === 3 && (
        <AuthenticatorStep
          invite={invite.invite}
          token={invite.token}
          password={password}
          onBack={() => setStep(2)}
          onComplete={(recoveryCodes) => {
            setPassword('')
            setCodes(recoveryCodes)
            setStep(4)
          }}
          onInvalidInvite={invite.markInvalid}
          onPasswordRejected={(message) => {
            setPasswordNotice(message || setupContent.errors.passwordRejected)
            setStep(2)
          }}
        />
      )}
      {step === 4 && <CodesStep codes={codes} />}
    </AuthShell>
  )
}
