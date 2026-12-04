import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { accountContent } from '../../content/account.js'
import { teamContent } from '../../content/team.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { inviteStaff } from '../../services/teamApi.js'
import { applyFieldErrors, isForbidden } from '../../utils/apiErrors.js'
import { describeReauthError } from '../../utils/reauthErrors.js'
import { inviteSchema } from '../../utils/teamSchemas.js'
import { Button } from '../Button/Button.jsx'
import { CodeField } from '../CodeField/CodeField.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { TextField } from '../TextField/TextField.jsx'
import './InviteForm.css'

const content = teamContent.form
const FIELDS = ['name', 'email', 'code']
// O contrato chama o código do app de `reauthCode`; no formulário é `code`.
const FIELD_ALIASES = { reauthCode: 'code' }

/**
 * Formulário de convite, dentro da folha (docs/design-painel-administrativo.md, 7.11): Nome, E-mail e
 * o código do app autenticador. A conta é sempre de recepção. `onInvited({ staff, setupUrl,
 * expiresAt })` quando a API aceitou: quem chamou troca a folha para a tela do link.
 */
export function InviteForm({ onInvited }) {
  const online = useOnlineStatus()
  const [formError, setFormError] = useState(null)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(inviteSchema), defaultValues: { name: '', email: '', code: '' } })

  async function onSubmit({ name, email, code }) {
    setFormError(null)

    try {
      onInvited(await inviteStaff({ name, email, reauthCode: code }))
    } catch (error) {
      const details = error.code === 'VALIDATION_ERROR' && Array.isArray(error.details) ? error.details : []

      if (error.code === 'REAUTH_FAILED') {
        setError('code', { type: 'server', message: teamContent.reauth.wrongCode }, { shouldFocus: true })
      } else if (error.code === 'EMAIL_IN_USE') {
        setError('email', { type: 'server', message: content.emailInUse }, { shouldFocus: true })
      } else if (!applyFieldErrors(setError, details.map(({ field, message }) => ({ field: FIELD_ALIASES[field] ?? field, message })), FIELDS)) {
        setFormError(isForbidden(error) ? teamContent.errors.forbidden : describeReauthError(error).message)
      }
    }
  }

  return (
    <form className="invite-form" noValidate onSubmit={handleSubmit(onSubmit)}>
      <TextField label={content.name} autoComplete="off" maxLength={100} error={errors.name?.message} {...register('name')} />
      <TextField
        label={content.email}
        hint={content.emailHint}
        type="email"
        autoComplete="off"
        error={errors.email?.message}
        {...register('email')}
      />
      <CodeField
        label={accountContent.codeLabel}
        hint={accountContent.codeHint}
        error={errors.code?.message}
        {...register('code')}
      />

      {formError && <Notice tone="error">{formError}</Notice>}

      <Button type="submit" variant="primary" busy={isSubmitting} busyLabel={content.submitting} disabled={!online}>
        {content.submit}
      </Button>
    </form>
  )
}
