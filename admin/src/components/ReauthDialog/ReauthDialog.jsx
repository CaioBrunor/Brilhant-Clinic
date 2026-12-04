import { zodResolver } from '@hookform/resolvers/zod'
import { useId, useState } from 'react'
import { useForm } from 'react-hook-form'
import { teamContent } from '../../content/team.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { codeOnlySchema } from '../../utils/authSchemas.js'
import { closeDialog } from '../../utils/dialog.js'
import { describeReauthError } from '../../utils/reauthErrors.js'
import { Button } from '../Button/Button.jsx'
import { CodeField } from '../CodeField/CodeField.jsx'
import { ModalDialog } from '../ModalDialog/ModalDialog.jsx'
import { Notice } from '../Notice/Notice.jsx'
import './ReauthDialog.css'
import { isForbidden } from '../../utils/apiErrors.js'

const content = teamContent

/**
 * Diálogo de uma ação da Equipe que pede o código do app autenticador (docs/design-painel-administrativo.md,
 * 6.9 e 7.11). `run(code)` faz a chamada e devolve o resultado, que vai para `onDone`; `onGone()`
 * roda se a conta já não existe (404). Código recusado aparece no próprio campo ("Código incorreto.
 * Tente de novo."); as demais falhas, num aviso dentro do diálogo, que continua aberto. `hard`:
 * ação difícil de desfazer (botão de alerta; clicar no fundo não fecha).
 */
export function ReauthDialog({ title, text, confirmLabel, busyLabel, hard = false, run, onDone, onGone, onClose }) {
  const online = useOnlineStatus()
  const textId = useId()
  const [failure, setFailure] = useState(null)
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(codeOnlySchema), defaultValues: { code: '' } })

  async function onSubmit({ code }) {
    setFailure(null)

    try {
      onDone(await run(code))
    } catch (error) {
      if (error.code === 'REAUTH_FAILED') {
        setError('code', { type: 'server', message: content.reauth.wrongCode }, { shouldFocus: true })
      } else if (error.status === 404) {
        onGone()
      } else if (isForbidden(error)) {
        setFailure(content.errors.forbidden)
      } else {
        setFailure(describeReauthError(error).message)
      }
    }
  }

  return (
    <ModalDialog
      title={title}
      descriptionId={textId}
      busy={isSubmitting}
      closeOnBackdrop={!hard}
      onOpen={() => setFocus('code')}
      onClose={onClose}
    >
      <form className="reauth-dialog__form" noValidate onSubmit={handleSubmit(onSubmit)}>
        <p id={textId} className="reauth-dialog__text">
          {text}
        </p>
        <CodeField
          label={content.reauth.codeLabel}
          hint={content.reauth.codeHint}
          error={errors.code?.message}
          {...register('code')}
        />
        {failure && <Notice tone="error">{failure}</Notice>}
        <div className="reauth-dialog__actions">
          <Button variant={hard ? 'primary' : 'secondary'} disabled={isSubmitting} onClick={closeDialog}>
            {content.reauth.back}
          </Button>
          <Button type="submit" variant={hard ? 'alert' : 'primary'} busy={isSubmitting} busyLabel={busyLabel} disabled={!online}>
            {confirmLabel}
          </Button>
        </div>
      </form>
    </ModalDialog>
  )
}
