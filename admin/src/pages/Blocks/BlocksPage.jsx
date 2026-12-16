import { CalendarOff, Plus, Trash2 } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import { BlockForm } from '../../components/BlockForm/BlockForm.jsx'
import { BlockStrip } from '../../components/BlockStrip/BlockStrip.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog.jsx'
import { ContactButtons } from '../../components/ContactButtons/ContactButtons.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { Sheet } from '../../components/Sheet/Sheet.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { agendaContent } from '../../content/agenda.js'
import { errorMessages } from '../../content/errors.js'
import { blocksContent } from '../../content/newAppointment.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { useRescueFocus } from '../../hooks/useRescueFocus.js'
import { deleteBlock, fetchBlocks, fetchProfessionals } from '../../services/appointmentsApi.js'
import { describeBlockDays } from '../../utils/agendaDay.js'
import { addDays, dayKeyOf, formatShortDay, formatTime, formatTimeRange, todayInClinic } from '../../utils/clinicDate.js'
import './BlocksPage.css'
import { describeLoadFailure, hasOwnMessage } from '../../utils/apiErrors.js'

const content = blocksContent
// A API limita a consulta de bloqueios a 62 dias e conta as duas pontas (de hoje até hoje + 61).
const WINDOW_DAYS = 62

// Texto do bloqueio para o rótulo do botão e o diálogo: "ter., 24 de nov.: Bloqueado das 12:00 às 14:00".
function blockLabel(block) {
  const when = block.allDay
    ? agendaContent.block.allDay
    : agendaContent.block.range(formatTime(block.startsAt), formatTime(block.endsAt))

  return `${describeBlockDays(block)}: ${when}`
}

function ConflictList({ conflicts }) {
  return (
    <ul className="blocks-page__conflicts" role="list">
      {conflicts.map((appointment) => (
        <li key={appointment.id} className="blocks-page__conflict">
          <p className="blocks-page__conflict-name">{appointment.patient.name}</p>
          <p className="blocks-page__conflict-when">
            {formatShortDay(dayKeyOf(appointment.startsAt))} · {formatTimeRange(appointment.startsAt, appointment.endsAt)}
          </p>
          <ContactButtons phone={appointment.patient.phone} />
        </li>
      ))}
    </ul>
  )
}

/**
 * Bloqueios (docs/design-painel-administrativo.md, 7.7): os bloqueios dos próximos 62 dias, do
 * mais próximo ao mais distante, "Novo bloqueio" (dia inteiro ou período) e "Apagar" com
 * confirmação. Os dois perfis fazem tudo isto. Bloquear NÃO cancela consultas: quando há
 * consultas no período, um aviso fixo lista os pacientes e os contatos para a equipe falar com
 * eles. O aviso não some sozinho.
 */
export function BlocksPage() {
  const online = useOnlineStatus()
  const today = todayInClinic()
  const blocks = useApiResource(
    (signal) => fetchBlocks({ from: today, to: addDays(today, WINDOW_DAYS - 1) }, signal),
    `${today}`,
  )
  const professional = useApiResource(
    (signal) => fetchProfessionals(signal).then((list) => list[0] ?? null),
    'professional',
  )
  const [formOpen, setFormOpen] = useState(false)
  // Depois de agir, o botão que abriu a folha segue na tela e recebe o foco; o "Apagar" do bloqueio apagado sai e o foco vai ao título.
  const rescueFocus = useRescueFocus(!blocks.refreshing)
  const opener = useRef(null)
  const [notice, setNotice] = useState(null)
  const [deleting, setDeleting] = useState(null)
  const [deleteState, setDeleteState] = useState({ busy: false, error: null })

  // Só os que ainda não terminaram, do mais próximo ao mais distante.
  const upcoming = useMemo(
    () =>
      (blocks.data ?? [])
        .filter((block) => new Date(block.endsAt) > new Date())
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt)),
    [blocks.data],
  )

  function openForm() {
    opener.current = document.activeElement
    setFormOpen(true)
  }

  function onCreated({ conflicts }) {
    setFormOpen(false)
    setNotice({
      tone: conflicts.length > 0 ? 'warning' : 'success',
      text: conflicts.length > 0 ? content.created.withConflicts(conflicts.length) : content.created.plain,
      conflicts,
    })
    blocks.reload()
    rescueFocus(opener.current)
  }

  async function confirmDelete() {
    setDeleteState({ busy: true, error: null })

    try {
      await deleteBlock(deleting.id)
      setDeleting(null)
      setNotice({ tone: 'success', text: content.deleted, conflicts: [] })
      blocks.reload()
      rescueFocus()
    } catch (error) {
      if (error.code === 'NOT_FOUND') {
        setDeleting(null)
        setNotice({ tone: 'warning', text: content.deleteDialog.conflict, conflicts: [] })
        blocks.reload()
        rescueFocus()
      } else {
        const known = hasOwnMessage(error)
        setDeleteState({ busy: false, error: known ? error.message : errorMessages.unexpected })
      }
    }
  }

  return (
    <div className="blocks-page">
      <div className="blocks-page__header">
        <PageHeading>{content.pageTitle}</PageHeading>
        <Button variant="primary" icon={Plus} onClick={openForm}>
          {content.create}
        </Button>
      </div>

      {notice && (
        <Notice tone={notice.tone} onClose={() => setNotice(null)}>
          <p>{notice.text}</p>
          {notice.conflicts.length > 0 && <ConflictList conflicts={notice.conflicts} />}
        </Notice>
      )}

      {blocks.status === 'loading' && (
        <div aria-busy="true">
          <output className="visually-hidden">{content.loading}</output>
          <ul className="blocks-page__list card-grid card-grid--even" role="list">
            {[0, 1, 2].map((item) => (
              <li key={item} className="blocks-page__skeleton">
                <Skeleton size="long" />
                <Skeleton size="short" />
              </li>
            ))}
          </ul>
        </div>
      )}

      {blocks.status === 'error' && (
        <div className="blocks-page__error">
          <Notice tone="error">{describeLoadFailure(blocks.error, content.loadFailed)}</Notice>
          <Button onClick={blocks.reload}>{content.retry}</Button>
        </div>
      )}

      {blocks.status === 'ready' && upcoming.length === 0 && (
        <div className="blocks-page__empty">
          <CalendarOff className="blocks-page__empty-icon" aria-hidden="true" strokeWidth={1.5} />
          <p>{content.empty}</p>
          <Button onClick={openForm}>{content.create}</Button>
        </div>
      )}

      {blocks.status === 'ready' && upcoming.length > 0 && (
        <>
          <ul className="blocks-page__list card-grid card-grid--even" role="list" aria-busy={blocks.refreshing || undefined}>
            {upcoming.map((block) => (
              <BlockStrip key={block.id} as="li" block={block} lead={describeBlockDays(block)}>
                <div className="blocks-page__delete">
                  <Button
                    variant="alert"
                    icon={Trash2}
                    disabled={!online}
                    aria-label={content.deleteBlockLabel(blockLabel(block))}
                    onClick={() => {
                      setDeleteState({ busy: false, error: null })
                      setDeleting(block)
                    }}
                  >
                    {content.delete}
                  </Button>
                </div>
              </BlockStrip>
            ))}
          </ul>
          <p className="blocks-page__note">{content.windowNote}</p>
        </>
      )}

      {formOpen && (
        <Sheet title={content.form.title} onClose={() => setFormOpen(false)} focusFirstField>
          {professional.status === 'ready' && professional.data ? (
            <BlockForm professional={professional.data} onCreated={onCreated} />
          ) : (
            <Notice tone="error">{content.form.catalogFailed}</Notice>
          )}
        </Sheet>
      )}

      {deleting && (
        <ConfirmDialog
          title={content.deleteDialog.title}
          text={content.deleteDialog.text(blockLabel(deleting))}
          confirmLabel={content.deleteDialog.confirm}
          busyLabel={content.deleteDialog.busy}
          hard
          busy={deleteState.busy}
          error={deleteState.error}
          offline={!online}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  )
}
