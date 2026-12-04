import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import { Button } from '../../components/Button/Button.jsx'
import { FormNotice } from '../../components/FormNotice/FormNotice.jsx'
import { GlowCard } from '../../components/GlowCard/GlowCard.jsx'
import { PatientPage } from '../../components/PatientPage/PatientPage.jsx'
import { TextField } from '../../components/TextField/TextField.jsx'
import { profileContent } from '../../content/account.js'
import { authContent } from '../../content/auth.js'
import { routes } from '../../content/navigation.js'
import { useAuth } from '../../contexts/useAuth.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { updateProfileRequest } from '../../services/authApi.js'
import { applyFieldErrors, describeAuthError } from '../../utils/authErrors.js'
import { profileSchema } from '../../utils/authSchemas.js'
import { phoneMask, withMask } from '../../utils/inputMask.js'
import { formatPhone } from '../../utils/phone.js'
import './ProfilePage.css'

const content = profileContent
const FIELDS = ['name', 'phone']

/*
 * Perfil: nome e telefone editáveis (React Hook Form + Zod), e-mail só leitura e botão Sair.
 * Depois de salvar, o usuário do AuthContext passa a refletir os dados novos.
 */
export function ProfilePage() {
  const { user, logout, updateUser, expireSession } = useAuth()
  const online = useOnlineStatus()
  const navigate = useNavigate()
  const [formError, setFormError] = useState(null)
  const [saved, setSaved] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [logoutFailed, setLogoutFailed] = useState(false)
  const logoutButton = useRef(null)

  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm({
    resolver: zodResolver(profileSchema),
    defaultValues: { name: user.name, phone: formatPhone(user.phone) },
  })

  // O botão fica desabilitado durante a saída e perde o foco; se a saída falhar, ele o recebe de volta.
  useEffect(() => {
    if (logoutFailed) {
      logoutButton.current?.focus()
    }
  }, [logoutFailed])

  async function onSubmit(values) {
    if (!online) {
      return
    }

    // Só o que mudou vai para a API.
    const changes = {}
    if (values.name !== user.name) {
      changes.name = values.name
    }
    if (values.phone !== formatPhone(user.phone)) {
      changes.phone = values.phone
    }

    // Só espaços a mais: depois de limpos pelo Zod, nada mudou. Volta ao estado salvo.
    if (Object.keys(changes).length === 0) {
      reset({ name: user.name, phone: formatPhone(user.phone) })
      return
    }

    try {
      const updated = await updateProfileRequest(changes)
      updateUser(updated)
      reset({ name: updated.name, phone: formatPhone(updated.phone) })
      setSaved(true)
    } catch (error) {
      if (error.code === 'UNAUTHENTICATED') {
        expireSession()
        return
      }

      const { message, fieldErrors } = describeAuthError(error)

      if (!applyFieldErrors(setError, fieldErrors, FIELDS)) {
        setFormError(message)
      }
    }
  }

  // O resultado da tentativa anterior sai a cada envio, mesmo quando a validação do cliente falha.
  function submit(event) {
    setFormError(null)
    setSaved(false)
    return handleSubmit(onSubmit)(event)
  }

  async function handleLogout() {
    setLeaving(true)
    setLogoutFailed(false)

    try {
      // Sai para o início antes de a sessão ser limpa; senão a rota protegida levaria ao login.
      await logout({
        afterConfirm: () => navigate(routes.home, { replace: true, flushSync: true }),
      })
    } catch {
      // Sem confirmação do servidor a sessão continua valendo: avisa e deixa tentar de novo.
      setLogoutFailed(true)
      setLeaving(false)
    }
  }

  return (
    <PatientPage title={content.title} intro={content.intro}>
      <GlowCard
        as="form"
        className="glass-card patient-panel profile__form patient-enter patient-enter--1"
        noValidate
        onSubmit={submit}
      >
        <TextField
          label={content.nameLabel}
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />
        <TextField
          label={content.phoneLabel}
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          hint={content.phoneHint}
          error={errors.phone?.message}
          {...withMask(phoneMask, register('phone'))}
        />
        <div className="profile__wide">
          <TextField
            label={content.emailLabel}
            type="email"
            value={user.email}
            readOnly
            hint={content.emailHint}
          />
        </div>

        {formError && <FormNotice tone="error">{formError}</FormNotice>}
        {saved && <FormNotice tone="success">{content.saved}</FormNotice>}
        {!online && <FormNotice tone="info">{authContent.offline}</FormNotice>}

        <Button
          type="submit"
          variant="solid"
          className="profile__save"
          disabled={!online || isSubmitting || !isDirty}
        >
          {isSubmitting ? content.saving : content.save}
        </Button>
      </GlowCard>

      <GlowCard className="glass-card patient-panel profile__session patient-enter patient-enter--2">
        {logoutFailed && <FormNotice tone="error">{authContent.errors.logout}</FormNotice>}
        <Button
          ref={logoutButton}
          type="button"
          className="profile__logout"
          onClick={handleLogout}
          disabled={leaving}
        >
          {leaving ? content.loggingOut : content.logout}
        </Button>
      </GlowCard>
    </PatientPage>
  )
}
