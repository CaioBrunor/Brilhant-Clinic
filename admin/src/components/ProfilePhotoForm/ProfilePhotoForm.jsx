import { Check, ImagePlus, Trash2, WifiOff } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { accountContent } from '../../content/account.js'
import { errorMessages } from '../../content/errors.js'
import { useStaffAuth } from '../../contexts/useStaffAuth.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { removeProfilePhoto, staffPhotoUrl, uploadProfilePhoto } from '../../services/adminApi.js'
import { describeRateLimit, isForbidden } from '../../utils/apiErrors.js'
import { PHOTO_TYPES, PhotoError, prepareProfilePhoto, readAsDataUrl } from '../../utils/profilePhoto.js'
import { AccountSection } from '../AccountSection/AccountSection.jsx'
import { Avatar } from '../Avatar/Avatar.jsx'
import { Button } from '../Button/Button.jsx'
import { ConfirmDialog } from '../ConfirmDialog/ConfirmDialog.jsx'
import { Notice } from '../Notice/Notice.jsx'
import './ProfilePhotoForm.css'

const content = accountContent.photo
const REJECTED_STATUSES = [413, 415, 422]

// A falha de salvar ou remover, em texto: limite de uso e origem recusada têm a mensagem própria.
function describeFailure(error, fallback) {
  if (error.status === 429) {
    return describeRateLimit(error)
  }

  if (isForbidden(error)) {
    return content.errors.forbidden
  }

  if (error.code === 'FORBIDDEN_ORIGIN') {
    return error.message
  }

  if (REJECTED_STATUSES.includes(error.status)) {
    return content.errors.rejected
  }

  // Sem resposta (status 0) ou falha do servidor (5xx): conexão ou servidor. O resto é inesperado.
  return error.status === 0 || error.status >= 500 ? fallback : errorMessages.unexpected
}

/**
 * Foto de perfil (docs/design-painel-administrativo.md, 15): cada pessoa da equipe envia, troca e remove a
 * própria foto. O navegador corta o quadrado central e reduz para 256 x 256 (utils/profilePhoto.js); a
 * pessoa vê a prévia redonda e só então salva. Sem conexão nada se envia. Não pede o código do autenticador
 * (não é uma mudança de segurança). O foco só se move em quatro pontos, sempre para um botão que existe.
 */
export function ProfilePhotoForm() {
  const { staff, updatePhotoVersion } = useStaffAuth()
  const online = useOnlineStatus()
  const helpId = useId()
  const inputRef = useRef(null)
  const pickRef = useRef(null)
  const saveRef = useRef(null)
  // Para onde o foco vai depois da próxima renderização (o botão ainda não existia ao chamar).
  const pendingFocus = useRef(null)
  // `preview`: { blob, url } da foto recortada que ainda não foi salva. A `url` é `data:` (a CSP não aceita `blob:`).
  const [preview, setPreview] = useState(null)
  const [notice, setNotice] = useState(null)
  const [saving, setSaving] = useState(false)
  const [removal, setRemoval] = useState(null)

  const currentUrl = staffPhotoUrl(staff.id, staff.photoVersion)
  const hasPhoto = currentUrl !== null

  useEffect(() => {
    const target = pendingFocus.current === 'save' ? saveRef : pickRef

    if (pendingFocus.current) {
      pendingFocus.current = null
      target.current?.focus()
    }
  })

  async function onFileChosen(event) {
    const file = event.target.files[0]
    // Escolher o mesmo arquivo de novo só dispara `change` se o campo estiver vazio.
    event.target.value = ''

    if (!file) {
      return
    }

    setNotice(null)

    try {
      const blob = await prepareProfilePhoto(file)
      const url = await readAsDataUrl(blob)
      pendingFocus.current = 'save'
      setPreview({ blob, url })
    } catch (error) {
      const code = error instanceof PhotoError ? error.code : 'unreadable'
      setNotice({ tone: 'error', text: content.errors[code] })
    }
  }

  async function save() {
    setSaving(true)
    setNotice(null)

    try {
      updatePhotoVersion(await uploadProfilePhoto(preview.blob))
      pendingFocus.current = 'pick'
      setPreview(null)
      setNotice({ tone: 'success', text: content.saved })
    } catch (error) {
      pendingFocus.current = 'save'
      setNotice({ tone: 'error', text: describeFailure(error, content.errors.saveFailed) })
    } finally {
      setSaving(false)
    }
  }

  function cancel() {
    pendingFocus.current = 'pick'
    setPreview(null)
    setNotice(null)
  }

  async function confirmRemoval() {
    setRemoval({ busy: true, error: null })

    try {
      await removeProfilePhoto()
      updatePhotoVersion(null)
      pendingFocus.current = 'pick'
      setRemoval(null)
      setNotice({ tone: 'success', text: content.removed })
    } catch (error) {
      setRemoval({ busy: false, error: describeFailure(error, content.errors.removeFailed) })
    }
  }

  const avatarUrl = preview ? preview.url : currentUrl
  const avatarAlt = preview ? content.altPreview : hasPhoto ? content.altCurrent : ''
  const status = preview ? content.statusPreview : hasPhoto ? content.statusCurrent : content.statusNone

  return (
    <AccountSection title={content.title}>
      <div className="profile-photo" aria-busy={saving || undefined}>
        <div className="profile-photo__row">
          <Avatar
            name={staff.name}
            photoUrl={avatarUrl}
            alt={avatarAlt}
            size="lg"
            className={preview ? 'profile-photo__avatar profile-photo__avatar--preview' : 'profile-photo__avatar'}
          />
          <div className="profile-photo__side">
            <p className="profile-photo__status" aria-live="polite">
              {status}
            </p>
            <div className="profile-photo__actions">
              <input
                ref={inputRef}
                type="file"
                accept={PHOTO_TYPES.join(',')}
                hidden
                onChange={onFileChosen}
              />
              {preview ? (
                <>
                  <Button
                    ref={saveRef}
                    variant="primary"
                    icon={Check}
                    busy={saving}
                    busyLabel={content.saving}
                    disabled={!online}
                    onClick={save}
                  >
                    {content.save}
                  </Button>
                  <Button disabled={saving} onClick={cancel}>
                    {content.cancel}
                  </Button>
                </>
              ) : (
                <>
                  <Button
                    ref={pickRef}
                    icon={ImagePlus}
                    disabled={!online}
                    aria-describedby={helpId}
                    onClick={() => inputRef.current.click()}
                  >
                    {hasPhoto ? content.change : content.choose}
                  </Button>
                  {hasPhoto && (
                    <Button
                      variant="ghost"
                      icon={Trash2}
                      disabled={!online}
                      onClick={() => setRemoval({ busy: false, error: null })}
                    >
                      {content.remove}
                    </Button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {notice && (
          <Notice tone={notice.tone} onClose={() => setNotice(null)}>
            {notice.text}
          </Notice>
        )}

        {!online && (
          <p className="profile-photo__offline">
            <WifiOff className="profile-photo__offline-icon" aria-hidden="true" strokeWidth={1.75} />
            {content.offline}
          </p>
        )}

        <p id={helpId} className="profile-photo__help">
          {content.help}
        </p>
      </div>

      {removal && (
        <ConfirmDialog
          title={content.removeDialog.title}
          text={content.removeDialog.text}
          confirmLabel={content.removeDialog.confirm}
          busyLabel={content.removeDialog.busy}
          keepLabel={content.removeDialog.keep}
          hard
          busy={removal.busy}
          error={removal.error}
          offline={!online}
          onConfirm={confirmRemoval}
          onClose={() => setRemoval(null)}
        />
      )}
    </AccountSection>
  )
}
