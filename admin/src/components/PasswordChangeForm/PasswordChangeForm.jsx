import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { accountContent } from '../../content/account.js'
import { changePassword } from '../../services/adminApi.js'
import { applyFieldErrors } from '../../utils/apiErrors.js'
import { accountPasswordSchema } from '../../utils/authSchemas.js'
import { AccountSection } from '../AccountSection/AccountSection.jsx'
import { Button } from '../Button/Button.jsx'
import { CodeField } from '../CodeField/CodeField.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { PasswordField } from '../PasswordField/PasswordField.jsx'
import { ReauthError } from '../ReauthError/ReauthError.jsx'

const content = accountContent
const FIELDS = ['currentPassword', 'newPassword', 'code']

/** Trocar a senha. Pede a senha atual e o código do app; as outras sessões são encerradas. */
export function PasswordChangeForm({ disabled }) {
  const [result, setResult] = useState(null)
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(accountPasswordSchema),
    defaultValues: { currentPassword: '', newPassword: '', code: '' },
  })

  async function onSubmit(values) {
    setResult(null)

    try {
      await changePassword(values)
      reset()
      setResult({ ok: true })
    } catch (error) {
      const fieldErrors = error.code === 'VALIDATION_ERROR' && Array.isArray(error.details) ? error.details : []

      if (!applyFieldErrors(setError, fieldErrors, FIELDS)) {
        setResult({ error })
      }
    }
  }

  return (
    <AccountSection title={content.password.title}>
      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        <PasswordField
          label={content.password.currentLabel}
          autoComplete="current-password"
          error={errors.currentPassword?.message}
          {...register('currentPassword')}
        />
        <PasswordField
          label={content.password.newLabel}
          hint={content.password.newHint}
          autoComplete="new-password"
          error={errors.newPassword?.message}
          {...register('newPassword')}
        />
        <CodeField
          label={content.codeLabel}
          hint={content.codeHint}
          error={errors.code?.message}
          {...register('code')}
        />
        {result?.error && <ReauthError error={result.error} />}
        {result?.ok && <Notice tone="success">{content.password.success}</Notice>}
        <Button
          type="submit"
          variant="primary"
          busy={isSubmitting}
          busyLabel={content.password.submitting}
          disabled={disabled}
        >
          {content.password.submit}
        </Button>
      </form>
    </AccountSection>
  )
}
