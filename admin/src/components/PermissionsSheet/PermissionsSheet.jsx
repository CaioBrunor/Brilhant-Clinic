import { useEffect, useEffectEvent } from 'react'
import { permissionsContent } from '../../content/permissions.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { fetchPermissions } from '../../services/teamApi.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import { Button } from '../Button/Button.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { PermissionsForm } from '../PermissionsForm/PermissionsForm.jsx'
import { Sheet } from '../Sheet/Sheet.jsx'
import { Skeleton } from '../Skeleton/Skeleton.jsx'
import './PermissionsSheet.css'

const content = permissionsContent
const ROWS = Array.from({ length: 8 }, (_, index) => index)

/**
 * Folha "Permissões de {nome}" (docs/design-painel-administrativo.md, 19.2). Abre com o foco no título e
 * SEMPRE com o que `GET /staff/:id/permissions` devolve agora, nunca com um padrão presumido (outra
 * sessão pode ter mudado). Carregando: oito linhas de esqueleto. Falhou: aviso e "Tentar novamente".
 * Conta que já não existe (404): `onGone()`. `onSaved({ staff })` quando salvou; `onClose()` ao fechar.
 */
export function PermissionsSheet({ person, onSaved, onGone, onClose }) {
  const permissions = useApiResource((signal) => fetchPermissions(person.id, signal), person.id)
  const gone = permissions.status === 'error' && permissions.error.status === 404
  const leave = useEffectEvent(onGone)

  useEffect(() => {
    if (gone) {
      leave()
    }
  }, [gone])

  return (
    <Sheet title={content.sheetTitle(person.name)} onClose={onClose}>
      {permissions.status === 'loading' && (
        <div className="permissions-sheet__skeleton" aria-busy="true">
          <output className="visually-hidden">{content.loading}</output>
          {ROWS.map((row) => (
            <div key={row} className="permissions-sheet__skeleton-row">
              <Skeleton size="long" />
            </div>
          ))}
        </div>
      )}

      {permissions.status === 'error' && !gone && (
        <div className="permissions-sheet__error">
          <Notice tone="error">{describeLoadFailure(permissions.error, content.loadFailed)}</Notice>
          <Button onClick={permissions.reload}>{content.retry}</Button>
        </div>
      )}

      {permissions.status === 'ready' && (
        <PermissionsForm person={person} initial={permissions.data} onSaved={onSaved} onGone={onGone} />
      )}
    </Sheet>
  )
}
