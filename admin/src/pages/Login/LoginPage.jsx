import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useSearchParams } from 'react-router'
import { AuthShell } from '../../components/AuthShell/AuthShell.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { CodeField } from '../../components/CodeField/CodeField.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PasswordField } from '../../components/PasswordField/PasswordField.jsx'
import { TextField } from '../../components/TextField/TextField.jsx'
import { errorMessages } from '../../content/errors.js'
import { loginContent } from '../../content/auth.js'
import { routes } from '../../content/navigation.js'
import { useStaffAuth } from '../../contexts/useStaffAuth.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { applyFieldErrors, describeRateLimit, hasOwnMessage } from '../../utils/apiErrors.js'
import { createLoginSchema } from '../../utils/authSchemas.js'
import './LoginPage.css'

const content = loginContent
const FIELDS = ['email', 'password', 'code']

// Avisos que a barra de endereço pode pedir (?motivo=...). Qualquer outro valor é ignorado.
const NOTICES = {
  sessao: content.notices.sessionEnded,
  'primeiro-acesso': content.notices.setupDone,
}

// A mensagem de cada falha. A de credenciais é uma só, de propósito: nunca diz qual fator errou
// nem se a conta existe.
function describeLoginError(error) {
  if (error.code === 'INVALID_CREDENTIALS') {
    return content.errors.invalidCredentials
  }

  if (error.status === 429) {
    return describeRateLimit(error)
  }

  if (error.code === 'VALIDATION_ERROR') {
    return content.errors.validation
  }

  if (hasOwnMessage(error)) {
    return error.message
  }

  return errorMessages.unexpected
}

export function LoginPage() {
  const { status, login } = useStaffAuth()
  const online = useOnlineStatus()
  const [searchParams] = useSearchParams()
  const [useRecovery, setUseRecovery] = useState(false)
  const [formError, setFormError] = useState(null)
  const [wait, setWait] = useState(null)
  const errorRef = useRef(null)
  const schema = useMemo(() => createLoginSchema(useRecovery), [useRecovery])
  const notice = NOTICES[searchParams.get('motivo')]

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '', code: '' },
  })

  useEffect(() => {
    setFocus('email')
  }, [setFocus])

  // Depois de uma falha, o foco vai ao aviso (já anunciado como alerta).
  useEffect(() => {
    if (formError) {
      errorRef.current?.focus()
    }
  }, [formError])

  // O 429 desabilita o botão pelo tempo que a API mandou esperar.
  useEffect(() => {
    if (!wait) {
      return undefined
    }

    const timer = setTimeout(() => setWait(null), wait.seconds * 1000)

    return () => clearTimeout(timer)
  }, [wait])

  // Já entrou (ou acabou de entrar): segue para a agenda, sem mostrar o formulário.
  if (status === 'authenticated') {
    return <Navigate to={routes.agenda} replace />
  }

  async function onSubmit(values) {
    if (!online) {
      return
    }

    try {
      await login(values)
    } catch (error) {
      if (error.code === 'INVALID_CREDENTIALS') {
        resetField('password')
      }

      if (error.status === 429 && error.retryAfter) {
        setWait({ seconds: error.retryAfter })
      }

      const fieldErrors = error.code === 'VALIDATION_ERROR' && Array.isArray(error.details) ? error.details : []

      if (!applyFieldErrors(setError, fieldErrors, FIELDS)) {
        setFormError(describeLoginError(error))
      }
    }
  }

  // O erro da tentativa anterior sai a cada envio, mesmo quando a validação do cliente falha.
  function submit(event) {
    setFormError(null)
    return handleSubmit(onSubmit)(event)
  }

  function toggleCodeKind() {
    resetField('code')
    setFormError(null)
    setUseRecovery((current) => !current)
  }

  return (
    <AuthShell pageTitle={content.pageTitle} title={content.title}>
      {notice && <Notice tone="info">{notice}</Notice>}

      <form className="auth-shell__form" noValidate onSubmit={submit}>
        <TextField
          label={content.emailLabel}
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          error={errors.email?.message}
          {...register('email')}
        />
        <PasswordField
          label={content.passwordLabel}
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <CodeField
          variant={useRecovery ? 'recovery' : 'totp'}
          label={useRecovery ? content.recoveryLabel : content.codeLabel}
          hint={useRecovery ? content.recoveryHint : content.codeHint}
          error={errors.code?.message}
          {...register('code')}
        />
        <Button variant="ghost" className="login__switch" onClick={toggleCodeKind}>
          {useRecovery ? content.useAuthenticator : content.useRecovery}
        </Button>

        {formError && (
          <Notice ref={errorRef} tone="error" tabIndex={-1}>
            {formError}
          </Notice>
        )}

        <Button
          type="submit"
          variant="primary"
          busy={isSubmitting}
          busyLabel={content.submitting}
          disabled={!online || Boolean(wait)}
        >
          {content.submit}
        </Button>
      </form>

      <p className="auth-shell__footnote">{content.lostAccess}</p>
    </AuthShell>
  )
}
