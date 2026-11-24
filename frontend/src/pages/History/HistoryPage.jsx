import { AppointmentCard } from '../../components/AppointmentCard/AppointmentCard.jsx'
import { AppointmentSkeleton } from '../../components/AppointmentSkeleton/AppointmentSkeleton.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { FormNotice } from '../../components/FormNotice/FormNotice.jsx'
import { GlowCard } from '../../components/GlowCard/GlowCard.jsx'
import { PatientPage } from '../../components/PatientPage/PatientPage.jsx'
import { historyContent } from '../../content/scheduling.js'
import { useAppointments } from '../../hooks/useAppointments.js'
import './HistoryPage.css'

const content = historyContent

/* Histórico: consultas passadas e canceladas, da mais recente para a mais antiga, de 20 em 20. */
export function HistoryPage() {
  const { status, appointments, hasMore, loadingMore, loadMoreFailed, loadMore, reload } =
    useAppointments('history')

  return (
    <PatientPage title={content.title} intro={content.intro}>
      {status === 'loading' && (
        <>
          <output className="visually-hidden">{content.loading}</output>
          <AppointmentSkeleton />
        </>
      )}

      {status === 'error' && (
        <div className="history__status">
          <FormNotice tone="error">{content.loadFailed}</FormNotice>
          <Button className="patient-page__retry" onClick={reload}>
            {content.retry}
          </Button>
        </div>
      )}

      {status === 'ready' && appointments.length === 0 && (
        <GlowCard
          as="p"
          className="history__empty glass-card patient-panel patient-enter patient-enter--1"
        >
          {content.empty}
        </GlowCard>
      )}

      {status === 'ready' && appointments.length > 0 && (
        <>
          <ul className="history__list patient-enter patient-enter--1" role="list">
            {appointments.map((appointment) => (
              <li key={appointment.id}>
                <AppointmentCard appointment={appointment} flat />
              </li>
            ))}
          </ul>

          {loadMoreFailed && <FormNotice tone="error">{content.loadMoreFailed}</FormNotice>}

          {hasMore && (
            <div className="history__more">
              <Button onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? content.loadingMore : content.loadMore}
              </Button>
            </div>
          )}
        </>
      )}
    </PatientPage>
  )
}
