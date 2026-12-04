import { CalendarPlus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { AppointmentCard } from '../../components/AppointmentCard/AppointmentCard.jsx'
import { AppointmentSkeleton } from '../../components/AppointmentSkeleton/AppointmentSkeleton.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog.jsx'
import { FormNotice } from '../../components/FormNotice/FormNotice.jsx'
import { GlowCard } from '../../components/GlowCard/GlowCard.jsx'
import { PatientPage } from '../../components/PatientPage/PatientPage.jsx'
import { RatingPrompt } from '../../components/RatingPrompt/RatingPrompt.jsx'
import { routes } from '../../content/navigation.js'
import { pwaContent } from '../../content/pwa.js'
import { agendaContent } from '../../content/scheduling.js'
import { useAuth } from '../../contexts/useAuth.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { useAppointments } from '../../hooks/useAppointments.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { cancelAppointment, fetchPendingRating } from '../../services/schedulingApi.js'
import { describeSchedulingError } from '../../utils/schedulingErrors.js'
import './AgendaPage.css'

const content = agendaContent

// Erros em que a consulta não pode ser cancelada de jeito nenhum: fecha o diálogo e atualiza a lista.
const FINAL_CANCEL_ERRORS = ['CANCEL_WINDOW_CLOSED', 'NOT_CANCELLABLE', 'NOT_FOUND']

/*
 * Minha agenda: próximas consultas (solicitadas ou confirmadas). Cancelar pede confirmação num
 * diálogo e só vale com conexão; o servidor decide o prazo (`canCancel`), a tela só o reflete.
 * No topo, quando há uma consulta realizada ainda sem nota, o cartão da pergunta de 0 a 10
 * (`RatingPrompt`). A chamada da nota é à parte: se falhar ou vier sem consulta, o cartão
 * simplesmente não aparece, e a agenda não é afetada. "Agora não" esconde o cartão só até a
 * página abrir de novo (estado em memória).
 */
export function AgendaPage() {
  const online = useOnlineStatus()
  const { expireSession } = useAuth()
  const { status, appointments, reload } = useAppointments('upcoming')
  const [target, setTarget] = useState(null)
  const [busy, setBusy] = useState(false)
  const [dialogError, setDialogError] = useState(null)
  const [notice, setNotice] = useState(null)
  const noticeRef = useRef(null)
  const rating = useApiResource((signal) => fetchPendingRating(signal), 'rating')
  const [ratingDismissed, setRatingDismissed] = useState(false)

  // O cartão cancelado some e o foco se perderia: ele vai para o aviso do resultado.
  useEffect(() => {
    if (notice) {
      noticeRef.current?.focus()
    }
  }, [notice])

  function openDialog(appointment) {
    setDialogError(null)
    setNotice(null)
    setTarget(appointment)
  }

  async function confirmCancel() {
    setBusy(true)
    setDialogError(null)

    try {
      await cancelAppointment(target.id)
      setTarget(null)
      setNotice({ tone: 'success', text: content.cancelledNotice })
      reload()
    } catch (error) {
      if (error.code === 'UNAUTHENTICATED') {
        expireSession()
      } else if (FINAL_CANCEL_ERRORS.includes(error.code)) {
        setTarget(null)
        setNotice({ tone: 'error', text: describeSchedulingError(error) })
        reload()
      } else {
        setDialogError(describeSchedulingError(error))
      }
    } finally {
      setBusy(false)
    }
  }

  return (
    <PatientPage title={content.title} intro={content.intro}>
      {rating.status === 'ready' && rating.data && !ratingDismissed && (
        <RatingPrompt
          appointment={rating.data}
          onDismiss={() => setRatingDismissed(true)}
          onUnauthenticated={expireSession}
        />
      )}

      {notice && (
        <div ref={noticeRef} className="agenda__notice" tabIndex={-1}>
          <FormNotice tone={notice.tone}>{notice.text}</FormNotice>
        </div>
      )}

      {status === 'loading' && (
        <>
          <output className="visually-hidden">{content.loading}</output>
          <AppointmentSkeleton />
        </>
      )}

      {status === 'error' && (
        <div className="agenda__status">
          <FormNotice tone="error">{content.loadFailed}</FormNotice>
          <Button className="patient-page__retry" onClick={reload}>
            {content.retry}
          </Button>
        </div>
      )}

      {status === 'ready' && appointments.length === 0 && (
        <GlowCard className="agenda__empty glass-card patient-panel patient-enter patient-enter--1">
          <CalendarPlus className="agenda__empty-icon" aria-hidden="true" strokeWidth={1.25} />
          <p>{content.empty}</p>
          <Button className="patient-page__retry" to={routes.scheduling} variant="solid">
            {content.emptyAction}
          </Button>
        </GlowCard>
      )}

      {status === 'ready' && appointments.length > 0 && (
        <ul className="agenda__list patient-enter patient-enter--1" role="list">
          {appointments.map((appointment) => (
            <li key={appointment.id}>
              <AppointmentCard appointment={appointment} onCancel={openDialog} />
            </li>
          ))}
        </ul>
      )}

      {target && (
        <ConfirmDialog
          title={content.dialog.title}
          description={content.dialog.detail}
          keepLabel={content.dialog.keep}
          confirmLabel={busy ? content.dialog.confirming : content.dialog.confirm}
          busy={busy}
          confirmDisabled={!online}
          error={dialogError}
          notice={online ? null : pwaContent.scheduling.offlineMessage}
          onConfirm={confirmCancel}
          onClose={() => setTarget(null)}
        />
      )}
    </PatientPage>
  )
}
