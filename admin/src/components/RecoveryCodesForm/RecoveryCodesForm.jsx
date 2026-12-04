import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { accountContent } from '../../content/account.js'
import { generateRecoveryCodes } from '../../services/adminApi.js'
import { codeOnlySchema } from '../../utils/authSchemas.js'
import { AccountSection } from '../AccountSection/AccountSection.jsx'
import { Button } from '../Button/Button.jsx'
import { CodeField } from '../CodeField/CodeField.jsx'
import { RecoveryCodes } from '../RecoveryCodes/RecoveryCodes.jsx'
import { ReauthError } from '../ReauthError/ReauthError.jsx'

const content = accountContent.recovery

/** Gerar 10 códigos de recuperação novos (os antigos deixam de valer), mostrados uma vez. */
export function RecoveryCodesForm({ disabled }) {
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
      const codes = await generateRecoveryCodes({ code })
      reset()
      setResult({ codes })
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
        <Button type="submit" busy={isSubmitting} busyLabel={content.submitting} disabled={disabled}>
          {content.submit}
        </Button>
      </form>
      {result?.codes && <RecoveryCodes codes={result.codes} warning={content.warning} />}
    </AccountSection>
  )
}
