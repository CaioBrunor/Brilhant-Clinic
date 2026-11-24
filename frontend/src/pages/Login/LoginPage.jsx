import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useId, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { AuthShell } from '../../components/AuthShell/AuthShell.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { FormNotice } from '../../components/FormNotice/FormNotice.jsx'
import { PasswordField } from '../../components/PasswordField/PasswordField.jsx'
import { TextField } from '../../components/TextField/TextField.jsx'
import { authContent } from '../../content/auth.js'
import { routes } from '../../content/navigation.js'
import { useAuth } from '../../contexts/useAuth.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { applyFieldErrors, describeAuthError } from '../../utils/authErrors.js'
import { loginSchema } from '../../utils/authSchemas.js'
import { buildReturnLink } from '../../utils/returnLink.js'
import { safeReturnPath } from '../../utils/safeReturnPath.js'

const content = authContent.login
const FIELDS = ['email', 'password']

export function LoginPage() {
  useDocumentTitle(content.pageTitle)

  const { status, login } = useAuth()
  const online = useOnlineStatus()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const [formError, setFormError] = useState(null)
  const rememberHintId = useId()

  // Vindo do cadastro, a página recebe o e-mail digitado e a mensagem neutra da API. Os dois
  // ficam no estado do componente e saem do histórico, para não reaparecerem ao recarregar.
  const [{ email: registeredEmail = '', notice }] = useState(() => location.state ?? {})

  useEffect(() => {
    if (location.state) {
      navigate(`${location.pathname}${location.search}`, { replace: true, state: null })
    }
  }, [location, navigate])

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    resetField,
    control,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: registeredEmail, password: '', remember: false },
  })

  // O e-mail já digitado segue para a recuperação de senha, para não ser digitado de novo.
  const typedEmail = useWatch({ control, name: 'email' })

  // Destino pedido (por exemplo /agendar), só se for um caminho interno seguro. Sem ele, entra
  // na área do paciente. O mesmo destino segue no link "Criar conta", para sobreviver ao desvio.
  const requestedReturn = safeReturnPath(searchParams.get('retorno'), null)
  const returnPath = requestedReturn ?? safeReturnPath(null)

  // Já entrou (ou acabou de entrar): segue para o destino, sem mostrar o formulário.
  if (status === 'authenticated') {
    return <Navigate to={returnPath} replace />
  }

  async function onSubmit(values) {
    if (!online) {
      return
    }

    try {
      await login(values)
    } catch (error) {
      const { message, fieldErrors } = describeAuthError(error)

      if (error.code === 'INVALID_CREDENTIALS') {
        resetField('password')
        setFocus('password')
      }

      if (!applyFieldErrors(setError, fieldErrors, FIELDS)) {
        setFormError(message)
      }
    }
  }

  // O erro da tentativa anterior sai a cada envio, mesmo quando a validação do cliente falha.
  function submit(event) {
    setFormError(null)
    return handleSubmit(onSubmit)(event)
  }

  return (
    <AuthShell title={content.title} intro={content.intro}>
      {notice && <FormNotice tone="success">{notice}</FormNotice>}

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

        <div className="auth-shell__options">
          <label className="auth-shell__check">
            <input type="checkbox" aria-describedby={rememberHintId} {...register('remember')} />
            {content.remember}
          </label>
          <Link
            className="auth-shell__link"
            to={buildReturnLink(routes.forgotPassword, requestedReturn)}
            state={{ email: typedEmail }}
          >
            {content.forgotAction}
          </Link>
          <p id={rememberHintId} className="auth-shell__hint">
            {content.rememberHint}
          </p>
        </div>

        {formError && <FormNotice tone="error">{formError}</FormNotice>}
        {!online && <FormNotice tone="info">{authContent.offline}</FormNotice>}

        <Button
          type="submit"
          variant="solid"
          className="auth-shell__submit"
          disabled={!online || isSubmitting}
        >
          {isSubmitting ? content.submitting : content.submit}
        </Button>
      </form>

      <div className="auth-shell__links">
        <p>
          {content.noAccountPrefix}{' '}
          <Link className="auth-shell__link" to={buildReturnLink(routes.register, requestedReturn)}>
            {content.createAccount}
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}
