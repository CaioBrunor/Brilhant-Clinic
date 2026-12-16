import { zodResolver } from '@hookform/resolvers/zod'
import { Lock } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { permissionsContent } from '../../content/permissions.js'
import { teamContent } from '../../content/team.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { savePermissions } from '../../services/teamApi.js'
import { isForbidden } from '../../utils/apiErrors.js'
import { codeOnlySchema } from '../../utils/authSchemas.js'
import { orderedPermissions, samePermissions, togglePermission } from '../../utils/permissionsRules.js'
import { describeReauthError } from '../../utils/reauthErrors.js'
import { Button } from '../Button/Button.jsx'
import { CodeField } from '../CodeField/CodeField.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { SwitchField } from '../SwitchField/SwitchField.jsx'
import './PermissionsForm.css'

const content = permissionsContent

/**
 * Formulário da folha de permissões (docs/design-painel-administrativo.md, 19.2). `initial` é a lista que a
 * API devolveu agora: nunca um padrão presumido. Os oito interruptores ficam em três grupos; "Preencher
 * anamnese" só liga com "Ver anamneses" ligado. Salvar manda o conjunto INTEIRO e o código do app
 * (mudar permissão é mudança de segurança, como as outras ações da Equipe). `onSaved({ staff })` quando a
 * API aceitou; `onGone()` se a conta já não existe (404). Sem mudança, nada é enviado.
 */
export function PermissionsForm({ person, initial, onSaved, onGone }) {
  const online = useOnlineStatus()
  const [original] = useState(() => new Set(initial))
  const [granted, setGranted] = useState(original)
  const [announcement, setAnnouncement] = useState('')
  const [formError, setFormError] = useState(null)
  const [unchanged, setUnchanged] = useState(false)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(codeOnlySchema), defaultValues: { code: '' } })
  const firstName = person.name.split(' ')[0]
  const canFill = granted.has('anamnesis.view')

  function toggle(key) {
    const { next, alsoTurnedOff } = togglePermission(granted, key)

    setGranted(next)
    setUnchanged(false)
    setAnnouncement(alsoTurnedOff ? content.fillTurnedOff : '')
  }

  async function save({ code }) {
    setFormError(null)

    try {
      onSaved(await savePermissions(person.id, { permissions: orderedPermissions(granted), reauthCode: code }))
    } catch (error) {
      if (error.code === 'REAUTH_FAILED') {
        setError('code', { type: 'server', message: teamContent.reauth.wrongCode }, { shouldFocus: true })
      } else if (error.status === 404) {
        onGone()
      } else if (isForbidden(error)) {
        setFormError(teamContent.errors.forbidden)
      } else {
        setFormError(describeReauthError(error).message)
      }
    }
  }

  function onSubmit(event) {
    if (samePermissions(granted, original)) {
      event.preventDefault()
      setUnchanged(true)
      return undefined
    }

    return handleSubmit(save)(event)
  }

  return (
    <form className="permissions-form" noValidate onSubmit={onSubmit}>
      <p className="permissions-form__intro">
        {content.intro(firstName)}
        {person.status === 'DISABLED' && ` ${content.introDisabled}`}
      </p>

      <div className="permissions-form__always">
        <div className="permissions-form__always-text">
          <p className="permissions-form__always-title">{content.always.title}</p>
          <p className="permissions-form__always-hint">{content.always.hint}</p>
        </div>
        <span className="permissions-form__always-chip">
          <Lock aria-hidden="true" strokeWidth={1.75} />
          {content.always.chip}
        </span>
      </div>

      {content.groups.map((group) => (
        <fieldset key={group.id} className="permissions-form__group" disabled={isSubmitting}>
          <legend className="permissions-form__legend">{group.legend}</legend>
          {group.note && <p className="permissions-form__note">{group.note}</p>}
          {group.items.map((item) => {
            const blocked = item.key === 'anamnesis.fill' && !canFill

            return (
              <SwitchField
                key={item.key}
                label={item.label}
                hint={blocked ? content.fillNeedsView : item.hint}
                checked={granted.has(item.key)}
                disabled={blocked}
                onChange={() => toggle(item.key)}
              />
            )
          })}
        </fieldset>
      ))}

      <output className="visually-hidden">{announcement}</output>

      <section className="permissions-form__owner" aria-labelledby="permissions-owner-title">
        <h3 id="permissions-owner-title" className="permissions-form__owner-title">
          <Lock aria-hidden="true" strokeWidth={1.75} />
          {content.ownerOnly.title}
        </h3>
        <p>{content.ownerOnly.intro}</p>
        <ul>
          {content.ownerOnly.items.map((item) => (
            <li key={item.name}>
              <strong>{item.name}</strong> {item.text}
            </li>
          ))}
        </ul>
      </section>

      <CodeField
        label={content.codeLabel}
        hint={teamContent.reauth.codeHint}
        error={errors.code?.message}
        {...register('code')}
      />

      {unchanged && <Notice tone="info">{content.nothingChanged}</Notice>}
      {formError && <Notice tone="error">{formError}</Notice>}

      <div className="permissions-form__save">
        <Button type="submit" variant="primary" busy={isSubmitting} busyLabel={content.saving} disabled={!online}>
          {content.save}
        </Button>
        <p className="permissions-form__save-hint">{online ? content.saveHint : content.offline}</p>
      </div>
    </form>
  )
}
