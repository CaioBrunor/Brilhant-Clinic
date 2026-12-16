import { Plus, Users } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/Button/Button.jsx'
import { InviteForm } from '../../components/InviteForm/InviteForm.jsx'
import { InviteLink } from '../../components/InviteLink/InviteLink.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { PermissionsSheet } from '../../components/PermissionsSheet/PermissionsSheet.jsx'
import { ReauthDialog } from '../../components/ReauthDialog/ReauthDialog.jsx'
import { Sheet } from '../../components/Sheet/Sheet.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { StaffCard } from '../../components/StaffCard/StaffCard.jsx'
import { permissionsContent } from '../../content/permissions.js'
import { teamContent } from '../../content/team.js'
import { useStaffAuth } from '../../contexts/useStaffAuth.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { disableStaff, fetchStaff, resetAccess } from '../../services/teamApi.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import './TeamPage.css'

const content = teamContent

/**
 * Equipe (docs/design-painel-administrativo.md, 7.11), só da proprietária. Lista as pessoas com o
 * estado da conta e permite convidar a recepção, redefinir o acesso e desativar; cada ação pede o
 * código do app autenticador. O link de primeiro acesso aparece UMA vez, numa folha, e só fica em
 * memória: fechar a folha o descarta. Quem entrou com código de recuperação não faz estas ações
 * (a API recusa o código de recuperação como reautenticação), e a tela avisa.
 */
export function TeamPage() {
  const { staff: me, signedInWithRecoveryCode } = useStaffAuth()
  const online = useOnlineStatus()
  const team = useApiResource((signal) => fetchStaff(signal), 'team')
  const [notice, setNotice] = useState(null)
  // `sheet`: a folha de convite. Sem `result`, mostra o formulário; com, o link (convite ou redefinição).
  const [sheet, setSheet] = useState(null)
  const [permissionsOf, setPermissionsOf] = useState(null)
  const [resetting, setResetting] = useState(null)
  const [disabling, setDisabling] = useState(null)
  // As pessoas que o servidor devolveu depois de uma ação, por cima da lista carregada (a identidade
  // da lista carregada diz a que lista elas se aplicam).
  const [local, setLocal] = useState({ base: null, changed: new Map() })

  const changed = team.data && local.base === team.data ? local.changed : new Map()
  const people = team.data
    ? [
        ...team.data.map((person) => changed.get(person.id) ?? person),
        ...[...changed.values()].filter((person) => !team.data.some(({ id }) => id === person.id)),
      ]
    : []
  const receptionCount = people.filter(({ role }) => role === 'RECEPTION').length
  const actionsOff = !online || signedInWithRecoveryCode

  function apply(person) {
    setLocal((current) => {
      const next = new Map(current.base === team.data ? current.changed : [])
      next.set(person.id, person)
      return { base: team.data, changed: next }
    })
  }

  function onInvited(result) {
    apply(result.staff)
    setSheet({ result, reset: false })
  }

  function onResetDone(result) {
    apply(result.staff)
    setResetting(null)
    setSheet({ result, reset: true })
  }

  function onDisabled({ staff: person }) {
    apply(person)
    setDisabling(null)
    setNotice({ tone: 'success', text: content.notices.disabled(person.name) })
  }

  function onPermissionsSaved({ staff: person }) {
    apply(person)
    setPermissionsOf(null)
    setNotice({ tone: 'success', text: permissionsContent.saved(person.name) })
  }

  function onGone() {
    setPermissionsOf(null)
    setResetting(null)
    setDisabling(null)
    setNotice({ tone: 'warning', text: content.errors.notFound })
    team.reload()
  }

  return (
    <div className="team-page">
      <div className="team-page__header">
        <PageHeading>{content.pageTitle}</PageHeading>
        <Button variant="primary" icon={Plus} disabled={actionsOff} onClick={() => setSheet({ result: null })}>
          {content.invite}
        </Button>
      </div>

      {signedInWithRecoveryCode && <Notice tone="info">{content.recoveryUsed}</Notice>}

      {notice && (
        <Notice tone={notice.tone} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      {team.status === 'loading' && (
        <div className="team-page__skeletons card-grid card-grid--even">
          <output className="visually-hidden">{content.loading}</output>
          {[0, 1, 2].map((index) => (
            <div key={index} className="team-page__skeleton" aria-hidden="true">
              <Skeleton size="long" />
              <Skeleton size="short" />
              <Skeleton />
            </div>
          ))}
        </div>
      )}

      {team.status === 'error' && (
        <div className="team-page__error">
          <Notice tone="error">{describeLoadFailure(team.error, content.loadFailed)}</Notice>
          <Button onClick={team.reload}>{content.retry}</Button>
        </div>
      )}

      {team.status === 'ready' && (
        <ul className="team-page__list card-grid card-grid--even" role="list" aria-busy={team.refreshing || undefined}>
          {people.map((person) => (
            <StaffCard
              key={person.id}
              person={person}
              canAct={person.id !== me.id}
              actionsOff={actionsOff}
              onPermissions={(target) => {
                setNotice(null)
                setPermissionsOf(target)
              }}
              onReset={setResetting}
              onDisable={setDisabling}
            />
          ))}
        </ul>
      )}

      {team.status === 'ready' && receptionCount === 0 && (
        <div className="team-page__empty">
          <Users className="team-page__empty-icon" aria-hidden="true" strokeWidth={1.5} />
          <p>{content.empty}</p>
          <Button disabled={actionsOff} onClick={() => setSheet({ result: null })}>
            {content.invite}
          </Button>
        </div>
      )}

      {sheet && (
        <Sheet
          title={sheet.result ? (sheet.reset ? content.link.titleReset : content.link.title) : content.form.title}
          onClose={() => setSheet(null)}
          focusFirstField={!sheet.result}
        >
          {sheet.result ? (
            <InviteLink
              name={sheet.result.staff.name}
              setupUrl={sheet.result.setupUrl}
              expiresAt={sheet.result.expiresAt}
              onClose={() => setSheet(null)}
            />
          ) : (
            <InviteForm onInvited={onInvited} />
          )}
        </Sheet>
      )}

      {permissionsOf && (
        <PermissionsSheet
          person={permissionsOf}
          onSaved={onPermissionsSaved}
          onGone={onGone}
          onClose={() => setPermissionsOf(null)}
        />
      )}

      {resetting && (
        <ReauthDialog
          title={content.resetDialog.title(resetting.name)}
          text={content.resetDialog.text}
          confirmLabel={content.resetDialog.confirm}
          busyLabel={content.resetDialog.busy}
          run={(code) => resetAccess(resetting.id, { reauthCode: code })}
          onDone={onResetDone}
          onGone={onGone}
          onClose={() => setResetting(null)}
        />
      )}

      {disabling && (
        <ReauthDialog
          title={content.disableDialog.title(disabling.name)}
          text={content.disableDialog.text}
          confirmLabel={content.disableDialog.confirm}
          busyLabel={content.disableDialog.busy}
          hard
          run={(code) => disableStaff(disabling.id, { reauthCode: code })}
          onDone={onDisabled}
          onGone={onGone}
          onClose={() => setDisabling(null)}
        />
      )}
    </div>
  )
}
