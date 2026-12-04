import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { Accordion } from '../../components/Accordion/Accordion.jsx'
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
import { registerRequest } from '../../services/authApi.js'
import { applyFieldErrors, describeAuthError } from '../../utils/authErrors.js'
import { registerSchema } from '../../utils/authSchemas.js'
import { phoneMask, withMask } from '../../utils/inputMask.js'
import { buildReturnLink } from '../../utils/returnLink.js'
import { safeReturnPath } from '../../utils/safeReturnPath.js'

const content = authContent.register
const FIELDS = ['name', 'email', 'phone', 'password']

// Aviso de privacidade, fechado por padrão para o card caber na tela. Sem caixa de "concordo".
const PRIVACY_ITEMS = [
  { id: 'privacidade', title: content.privacy.title, content: <p>{content.privacy.text}</p> },
]

export function RegisterPage() {
  useDocumentTitle(content.pageTitle)

  const { status } = useAuth()
  const online = useOnlineStatus()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  // Destino que veio do login (por exemplo /agendar); segue para o login depois do cadastro.
  const requestedReturn = safeReturnPath(searchParams.get('retorno'), null)
  const [formError, setFormError] = useState(null)

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: '', email: '', phone: '', password: '' },
  })

  if (status === 'authenticated') {
    return <Navigate to={requestedReturn ?? routes.account} replace />
  }

  async function onSubmit(values) {
    if (!online) {
      return
    }

    try {
      const message = await registerRequest(values)
      // O cadastro é neutro e não entra sozinho: leva ao login, com o e-mail já preenchido.
      navigate(buildReturnLink(routes.login, requestedReturn), { state: { email: values.email, notice: message } })
    } catch (error) {
      const { message, fieldErrors } = describeAuthError(error)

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
    <AuthShell title={content.title} intro={content.intro} photo="full">
      <form className="auth-shell__form" noValidate onSubmit={submit}>
        <TextField
          label={content.nameLabel}
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
        <TextField
          label={content.emailLabel}
          type="email"
          inputMode="email"
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          error={errors.email?.message}
          {...register('email')}
        />
        {/* Campos curtos lado a lado em telas largas, para o card caber sem rolar. */}
        <div className="auth-shell__pair">
          <TextField
            label={content.phoneLabel}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            hint={content.phoneHint}
            error={errors.phone?.message}
            {...withMask(phoneMask, register('phone'))}
          />
          <PasswordField
            label={content.passwordLabel}
            autoComplete="new-password"
            hint={content.passwordHint}
            error={errors.password?.message}
            {...register('password')}
          />
        </div>

        <Accordion headingLevel={2} items={PRIVACY_ITEMS} />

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
          {content.hasAccountPrefix}{' '}
          <Link className="auth-shell__link" to={buildReturnLink(routes.login, requestedReturn)}>
            {content.signIn}
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}
