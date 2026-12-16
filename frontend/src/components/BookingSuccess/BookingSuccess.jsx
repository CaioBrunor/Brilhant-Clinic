import { CircleCheck, Clock } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { routes } from '../../content/navigation.js'
import { schedulingContent } from '../../content/scheduling.js'
import { capitalizeFirst, formatTime, formatWeekdayAndDate } from '../../utils/clinicDate.js'
import { Button } from '../Button/Button.jsx'
import { GlowCard } from '../GlowCard/GlowCard.jsx'
import './BookingSuccess.css'

const content = schedulingContent.success

/**
 * Resultado do pedido. O agendamento nasce "solicitado": a tela diz isso e que a clínica
 * confirma pelo WhatsApp, e nunca fala de confirmação nem de pagamento. As regiões do rosto vêm
 * da resposta do servidor (o pedido guardado), só pelo nome: o preço não volta depois do pedido.
 */
export function BookingSuccess({ appointment, onScheduleAnother }) {
  const titleRef = useRef(null)

  // O formulário some; o foco vai para o resultado, que o leitor de tela lê em seguida.
  useEffect(() => {
    titleRef.current?.focus()
  }, [])

  const { summary } = content
  const { faceRegions = [], faceRegionsDeferred = false } = appointment
  const hasRegions = faceRegions.length > 0 || faceRegionsDeferred

  return (
    <GlowCard
      as="section"
      className="booking-success glass-card"
      aria-labelledby="booking-success-title"
    >
      <div className="booking-success__head">
        <span className="booking-success__badge">
          <CircleCheck className="booking-success__icon" aria-hidden="true" strokeWidth={1.25} />
        </span>
        <h2 id="booking-success-title" ref={titleRef} className="booking-success__title" tabIndex={-1}>
          {content.title}
        </h2>
      </div>

      <dl className="booking-success__summary">
        <div className="booking-success__day">
          <dt className="visually-hidden">{summary.day}</dt>
          <dd>{capitalizeFirst(formatWeekdayAndDate(appointment.startsAt))}</dd>
        </div>
        <div className="booking-success__time">
          <dt className="visually-hidden">{summary.time}</dt>
          <dd>{formatTime(appointment.startsAt)}</dd>
        </div>
        <div className="booking-success__what">
          <dt className="visually-hidden">{summary.service}</dt>
          <dd>{appointment.service.name}</dd>
          <dt className="visually-hidden">{summary.professional}</dt>
          <dd>{appointment.professional.name}</dd>
        </div>
        {hasRegions && (
          <div className="booking-success__regions">
            <dt className="visually-hidden">{summary.regions}</dt>
            <dd>
              {faceRegionsDeferred ? (
                summary.regionsDeferred
              ) : (
                <ul role="list" className="booking-success__regions-list">
                  {faceRegions.map((region) => (
                    <li key={region.key}>{region.label}</li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        )}
      </dl>

      <div className="booking-success__state">
        <p className="booking-success__status">
          <Clock className="booking-success__status-icon" aria-hidden="true" strokeWidth={1.5} />
          <span>{content.status}</span>
        </p>
        <p className="booking-success__whatsapp">{content.whatsapp}</p>
      </div>

      <div className="booking-success__actions">
        <Button to={routes.account} variant="solid">
          {content.seeAgenda}
        </Button>
        <Button onClick={onScheduleAnother}>{content.another}</Button>
      </div>
    </GlowCard>
  )
}
