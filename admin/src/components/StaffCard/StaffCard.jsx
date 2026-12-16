import { KeyRound, ShieldAlert, SlidersHorizontal } from 'lucide-react'
import { PERMISSION_KEYS, permissionsContent } from '../../content/permissions.js'
import { teamContent } from '../../content/team.js'
import { staffPhotoUrl } from '../../services/adminApi.js'
import { formatDateTime, formatDayMonthTime } from '../../utils/clinicDate.js'
import { Avatar } from '../Avatar/Avatar.jsx'
import { Button } from '../Button/Button.jsx'
import { StaffStateChip } from '../StaffStateChip/StaffStateChip.jsx'
import './StaffCard.css'

const content = teamContent

/**
 * Cartão de uma pessoa da equipe (docs/design-painel-administrativo.md, 7.11 e 15.7): avatar (foto ou inicial), nome, e-mail, perfil,
 * estado, último acesso, quando o primeiro acesso foi concluído (para a proprietária conferir que
 * foi mesmo a pessoa), entradas recusadas e bloqueio por códigos errados. A proprietária e a própria
 * conta não têm ações; as demais têm "Permissões" (a folha de 19.2, com "N de 8 permissões ligadas." no
 * cartão), "Redefinir acesso" (também reativa) e "Desativar". `actionsOff`
 * desabilita as ações (sem conexão, ou entrou com código de recuperação).
 */
export function StaffCard({ person, canAct, actionsOff, onPermissions, onReset, onDisable }) {
  const owner = person.role === 'OWNER'
  const disabled = person.status === 'DISABLED'

  return (
    <li className="staff-card">
      <div className="staff-card__head">
        <Avatar name={person.name} photoUrl={staffPhotoUrl(person.id, person.photoVersion)} size="md" />
        <div className="staff-card__identity">
          <h3 className="staff-card__name">{person.name}</h3>
          <p className="staff-card__email">{person.email}</p>
        </div>
        <StaffStateChip state={person.status} />
      </div>

      <p className="staff-card__meta">
        {content.roles[person.role]} ·{' '}
        {person.lastLoginAt ? content.lastAccess(formatDayMonthTime(person.lastLoginAt)) : content.neverEntered}
      </p>

      {person.firstAccessCompletedAt && (
        <p className="staff-card__meta">
          {content.firstAccessDone(formatDateTime(person.firstAccessCompletedAt))}. {content.firstAccessCheck}
        </p>
      )}

      {person.failedLoginsSinceLastLogin > 0 && (
        <p className="staff-card__alert">
          <ShieldAlert className="staff-card__alert-icon" aria-hidden="true" strokeWidth={1.75} />
          {content.refusedLogins(person.failedLoginsSinceLastLogin)}
        </p>
      )}

      {person.codeLocked && (
        <p className="staff-card__alert">
          <ShieldAlert className="staff-card__alert-icon" aria-hidden="true" strokeWidth={1.75} />
          {content.codeLocked}
        </p>
      )}

      {!owner && Array.isArray(person.permissions) && (
        <p className="staff-card__meta">
          {permissionsContent.summary(person.permissions.length, PERMISSION_KEYS.length)}
        </p>
      )}

      {canAct && !owner && (
        <div className="staff-card__actions">
          <Button
            icon={SlidersHorizontal}
            disabled={actionsOff}
            aria-label={content.label(permissionsContent.button, person.name)}
            onClick={() => onPermissions(person)}
          >
            {permissionsContent.button}
          </Button>
          <Button
            icon={KeyRound}
            disabled={actionsOff}
            aria-label={content.label(content.reset, person.name)}
            onClick={() => onReset(person)}
          >
            {content.reset}
          </Button>
          {!disabled && (
            <Button
              variant="alert"
              disabled={actionsOff}
              aria-label={content.label(content.disable, person.name)}
              onClick={() => onDisable(person)}
            >
              {content.disable}
            </Button>
          )}
          {disabled && <span className="staff-card__hint">{content.reactivateHint}</span>}
        </div>
      )}
    </li>
  )
}
