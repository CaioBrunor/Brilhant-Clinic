import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router'
import { AuthShell } from '../../components/AuthShell/AuthShell.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { FormNotice } from '../../components/FormNotice/FormNotice.jsx'
import { PasswordField } from '../../components/PasswordField/PasswordField.jsx'
import { TextField } from '../../components/TextField/TextField.jsx'
import { authContent } from '../../content/auth.js'
import { clinic } from '../../content/clinic.js'
import { routes } from '../../content/navigation.js'
import { useAuth } from '../../contexts/useAuth.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { confirmPasswordReset, requestPasswordReset } from '../../services/authApi.js'
import { applyFieldErrors, describeAuthError } from '../../utils/authErrors.js'
import { forgotPasswordSchema, resetPasswordSchema } from '../../utils/authSchemas.js'
import { buildWhatsAppUrl } from '../../utils/contact.js'
import { buildReturnLink } from '../../utils/returnLink.js'
import { safeReturnPath } from '../../utils/safeReturnPath.js'

const content = authContent.forgot
// Só quando o servidor não tem envio de e-mail configurado (503 MAIL_UNAVAILABLE).
const WHATSAPP_URL = buildWhatsAppUrl(clinic.whatsapp, content.whatsappGreeting)

/**
 * Recuperação de senha em dois passos, na mesma página: (1) o e-mail recebe um código de
 * 6 dígitos; (2) o código e a senha nova. As respostas da API não dizem se o e-mail tem conta.
 * Ao terminar, leva ao login com o e-mail preenchido e o aviso de senha alterada.
 */
export function ForgotPasswordPage() {
  useDocumentTitle(content.pageTitle)

  const { status } = useAuth()
  const online = useOnlineStatus()
  const location = useLocation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const requestedReturn = safeReturnPath(searchParams.get('retorno'), null)
  const loginLink = buildReturnLink(routes.login, requestedReturn)

  // O e-mail digitado no login chega pelo estado da navegação e sai do histórico, como no login.
  // Depois, guarda o último e-mail usado, para "Usar outro e-mail" voltar com ele preenchido.
  const [email, setEmail] = useState(() => location.state?.email ?? '')
  // Passo 2 quando há e-mail: { email, notice }, com o aviso da API (null em "Já tenho um código").
  const [sent, setSent] = useState(null)
  // Voltou do passo 2: o passo 1 recebe o foco no campo de e-mail.
  const [cameBack, setCameBack] = useState(false)

  useEffect(() => {
    if (location.state) {
      navigate(`${location.pathname}${location.search}`, { replace: true, state: null })
    }
  }, [location, navigate])

  if (status === 'authenticated') {
    return <Navigate to={requestedReturn ?? routes.account} replace />
  }

  const intro = sent ? (
    <>
      {content.confirmIntroPrefix} <strong>{sent.email}</strong> {content.confirmIntroSuffix}
    </>
  ) : (
    content.requestIntro
  )

  return (
    <AuthShell title={content.title} intro={intro}>
      {sent ? (
        <ConfirmStep
          email={sent.email}
          notice={sent.notice}
          online={online}
          onChangeEmail={() => {
            setCameBack(true)
            setSent(null)
          }}
          onDone={(message) =>
            navigate(loginLink, { state: { email: sent.email, notice: message } })
          }
        />
      ) : (
        <RequestStep
          defaultEmail={email}
          focusOnMount={cameBack}
          online={online}
          onSent={(sentTo, notice) => {
            setEmail(sentTo)
            setSent({ email: sentTo, notice })
          }}
        />
      )}

      <div className="auth-shell__links">
        <p>
          {content.rememberedPrefix}{' '}
          <Link className="auth-shell__link" to={loginLink}>
            {content.signIn}
          </Link>
        </p>
      </div>
    </AuthShell>
  )
}

/**
 * Passo 1: o e-mail que recebe o código. "Já tenho um código" vai ao passo 2 sem pedir outro:
 * quem sai para ler o e-mail e volta com a página recarregada não perde o código recebido.
 */
function RequestStep({ defaultEmail, focusOnMount, online, onSent }) {
  const [formError, setFormError] = useState(null)
  const [mailUnavailable, setMailUnavailable] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: defaultEmail },
  })

  // Ao voltar do passo 2 ("Usar outro e-mail"), o botão clicado some: o foco vem para o e-mail.
  useEffect(() => {
    if (focusOnMount) {
      setFocus('email')
    }
  }, [focusOnMount, setFocus])

  async function onSubmit({ email }) {
    if (!online) {
      return
    }

    try {
      onSent(email, await requestPasswordReset({ email }))
    } catch (error) {
      const { message, fieldErrors } = describeAuthError(error)
      setMailUnavailable(error.code === 'MAIL_UNAVAILABLE')

      if (!applyFieldErrors(setError, fieldErrors, ['email'])) {
        setFormError(message)
      }
    }
  }

  // O erro da tentativa anterior sai a cada envio, mesmo quando a validação do cliente falha.
  function submit(event) {
    setFormError(null)
    setMailUnavailable(false)
    return handleSubmit(onSubmit)(event)
  }

  // Valida o e-mail como no envio, mas não chama a API: o código já foi recebido.
  function continueWithCode(event) {
    setFormError(null)
    setMailUnavailable(false)
    return handleSubmit(({ email }) => onSent(email, null))(event)
  }

  return (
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

      {formError && <FormNotice tone="error">{formError}</FormNotice>}
      {mailUnavailable && (
        <p className="auth-shell__fallback">
          <a className="auth-shell__link" href={WHATSAPP_URL} target="_blank" rel="noopener noreferrer">
            {content.unavailableAction}
            <span className="visually-hidden"> (abre em nova aba)</span>
          </a>
        </p>
      )}
      {!online && <FormNotice tone="info">{authContent.offline}</FormNotice>}

      <Button
        type="submit"
        variant="solid"
        className="auth-shell__submit"
        disabled={!online || isSubmitting}
      >
        {isSubmitting ? content.requestSubmitting : content.requestSubmit}
      </Button>

      <p className="auth-shell__options">
        <button
          type="button"
          className="auth-shell__link auth-shell__link-button"
          onClick={continueWithCode}
        >
          {content.haveCode}
        </button>
      </p>
    </form>
  )
}

/** Passo 2: o código recebido e a senha nova. Também reenvia o código ou volta ao passo 1. */
function ConfirmStep({ email, notice, online, onChangeEmail, onDone }) {
  const [formError, setFormError] = useState(null)
  // O aviso é recriado a cada reenvio (chave nova), para ser lido de novo.
  const [info, setInfo] = useState({ text: notice, key: 0 })
  const [resending, setResending] = useState(false)

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    resetField,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { code: '', password: '' },
  })

  useEffect(() => {
    setFocus('code')
  }, [setFocus])

  async function onSubmit({ code, password }) {
    if (!online) {
      return
    }

    try {
      onDone(await confirmPasswordReset({ email, code, password }))
    } catch (error) {
      const { message, fieldErrors } = describeAuthError(error)

      if (error.code === 'INVALID_RESET_CODE') {
        resetField('code')
        setError('code', { type: 'server', message }, { shouldFocus: true })
        return
      }

      if (!applyFieldErrors(setError, fieldErrors, ['code', 'password'])) {
        setFormError(message)
      }
    }
  }

  function submit(event) {
    setFormError(null)
    return handleSubmit(onSubmit)(event)
  }

  // Durante o reenvio o botão fica com aria-disabled (e não disabled): assim ele não perde o foco
  // de quem usa teclado; o bloqueio é feito aqui.
  async function resend() {
    if (!online || resending) {
      return
    }

    setFormError(null)
    setResending(true)

    try {
      const text = await requestPasswordReset({ email })
      setInfo((current) => ({ text, key: current.key + 1 }))
    } catch (error) {
      setInfo((current) => ({ text: null, key: current.key + 1 }))
      setFormError(describeAuthError(error).message)
    } finally {
      setResending(false)
    }
  }

  return (
    <form className="auth-shell__form" noValidate onSubmit={submit}>
      {info.text && (
        <FormNotice key={info.key} tone="success">
          {info.text}
        </FormNotice>
      )}

      {/* Para o gerenciador de senhas salvar a senha nova na conta certa. */}
      <input type="email" name="username" autoComplete="username" value={email} readOnly hidden />

      {/* Sem maxLength: um código colado como "123 456" seria cortado; o schema tira os espaços. */}
      <TextField
        label={content.codeLabel}
        inputMode="numeric"
        autoComplete="one-time-code"
        hint={content.codeHint}
        error={errors.code?.message}
        {...register('code')}
      />
      <PasswordField
        label={content.passwordLabel}
        autoComplete="new-password"
        hint={content.passwordHint}
        error={errors.password?.message}
        {...register('password')}
      />

      <div className="auth-shell__options">
        <button
          type="button"
          className="auth-shell__link auth-shell__link-button"
          onClick={resend}
          aria-disabled={!online || resending}
        >
          {resending ? content.resending : content.resend}
        </button>
        <button
          type="button"
          className="auth-shell__link auth-shell__link-button"
          onClick={onChangeEmail}
        >
          {content.changeEmail}
        </button>
      </div>

      {formError && <FormNotice tone="error">{formError}</FormNotice>}
      {!online && <FormNotice tone="info">{authContent.offline}</FormNotice>}

      <Button
        type="submit"
        variant="solid"
        className="auth-shell__submit"
        disabled={!online || isSubmitting}
      >
        {isSubmitting ? content.confirmSubmitting : content.confirmSubmit}
      </Button>
    </form>
  )
}
