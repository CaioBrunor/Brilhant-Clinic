import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { accountContent } from '../../content/account.js'
import { revokeOtherSessions } from '../../services/adminApi.js'
import { codeOnlySchema } from '../../utils/authSchemas.js'
import { AccountSection } from '../AccountSection/AccountSection.jsx'
import { Button } from '../Button/Button.jsx'
import { CodeField } from '../CodeField/CodeField.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { ReauthError } from '../ReauthError/ReauthError.jsx'

const content = accountContent.sessions

/** Encerrar as outras sessões (outros aparelhos e navegadores). A atual continua aberta. */
export function SessionsForm({ disabled }) {
  const [result, setResult] = useState(null)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(codeOnlySchema), defaultValues: { code: '' } })

  async function onSubmit({ code }) {
    setResult(null)

    try {
      await revokeOtherSessions({ code })
      reset()
      setResult({ ok: true })
    } catch (error) {
      setResult({ error })
    }
  }

  return (
    <AccountSection title={content.title}>
      <p>{content.text}</p>
      <form noValidate onSubmit={handleSubmit(onSubmit)}>
        <CodeField
          label={accountContent.codeLabel}
          hint={accountContent.codeHint}
          error={errors.code?.message}
          {...register('code')}
        />
        {result?.error && <ReauthError error={result.error} />}
        {result?.ok && <Notice tone="success">{content.success}</Notice>}
        <Button variant="alert" type="submit" busy={isSubmitting} busyLabel={content.submitting} disabled={disabled}>
          {content.submit}
        </Button>
      </form>
    </AccountSection>
  )
}
