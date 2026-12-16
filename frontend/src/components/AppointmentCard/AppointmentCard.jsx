import {
  CheckCheck,
  CircleCheck,
  CircleSlash,
  CircleX,
  Clock,
  MessageCircle,
  UserX,
} from 'lucide-react'
import { agendaContent, statusLabels } from '../../content/scheduling.js'
import { clinic } from '../../content/clinic.js'
import { buildWhatsAppUrl } from '../../utils/contact.js'
import {
  capitalizeFirst,
  formatDateBlock,
  formatTime,
  formatWeekdayAndDate,
} from '../../utils/clinicDate.js'
import { Button } from '../Button/Button.jsx'
import { GlowCard } from '../GlowCard/GlowCard.jsx'
import './AppointmentCard.css'

const STATUS_ICONS = {
  REQUESTED: Clock,
  CONFIRMED: CircleCheck,
  CANCELLED: CircleX,
  COMPLETED: CheckCheck,
  NO_SHOW: UserX,
  DECLINED: CircleSlash,
}

const CLINIC_WHATSAPP_URL = buildWhatsAppUrl(clinic.whatsapp, agendaContent.tooLateGreeting)
const DECLINED_WHATSAPP_URL = buildWhatsAppUrl(clinic.whatsapp, agendaContent.declinedGreeting)

/**
 * Cartão de um agendamento: dia e hora (fuso da clínica), procedimento, profissional e estado.
 * O estado vai sempre em texto, com ícone, numa etiqueta; a cor da borda só reforça. O bloco de
 * data é decorativo (ajuda a varrer a lista pelo número do dia): o texto completo está no
 * <time>. Com `onCancel`, mostra a ação "Cancelar" quando o servidor permite (`canCancel`) e,
 * senão, a orientação de falar com a clínica pelo WhatsApp. Sem `onCancel` (histórico), o
 * cartão é só leitura. As regiões do rosto vão só pelo nome (o preço não volta depois do
 * pedido); pedidos antigos, sem regiões, não ganham a linha. `flat` tira o desfoque do vidro (o Histórico pode ter dezenas de cartões).
 */
export function AppointmentCard({ appointment, onCancel, flat = false }) {
  const { faceRegions = [], faceRegionsDeferred = false } = appointment
  const StatusIcon = STATUS_ICONS[appointment.status] ?? Clock
  const block = formatDateBlock(appointment.startsAt)

  return (
    <GlowCard as="article" className={['appointment-card', 'glass-card', flat && 'appointment-card--flat'].filter(Boolean).join(' ')} data-status={appointment.status}>
      <div className="appointment-card__date" aria-hidden="true">
        <span className="appointment-card__date-weekday">{block.weekday}</span>
        <span className="appointment-card__date-day">{block.day}</span>
        <span className="appointment-card__date-month">{block.month}</span>
      </div>

      <div className="appointment-card__main">
        <header className="appointment-card__when">
          <time dateTime={appointment.startsAt}>
            <span className="appointment-card__day">
              {capitalizeFirst(formatWeekdayAndDate(appointment.startsAt))}
            </span>
            <span className="appointment-card__time">{formatTime(appointment.startsAt)}</span>
          </time>
        </header>

        <dl className="appointment-card__details">
          <dt className="visually-hidden">{agendaContent.fields.service}</dt>
          <dd className="appointment-card__service">{appointment.service.name}</dd>
          <dt className="visually-hidden">{agendaContent.fields.professional}</dt>
          <dd className="appointment-card__professional">{appointment.professional.name}</dd>
        </dl>

        {(faceRegions.length > 0 || faceRegionsDeferred) && (
          <p className="appointment-card__regions">
            {faceRegionsDeferred
              ? agendaContent.regionsDeferred
              : agendaContent.regions(faceRegions.map((region) => region.label).join(', '))}
          </p>
        )}
      </div>

      <p className="appointment-card__status">
        <StatusIcon className="appointment-card__status-icon" aria-hidden="true" strokeWidth={1.5} />
        <span>{statusLabels[appointment.status] ?? appointment.status}</span>
      </p>

      {appointment.status === 'DECLINED' && (
        <div className="appointment-card__actions appointment-card__late">
          <p>{agendaContent.declinedGuidance}</p>
          <Button href={DECLINED_WHATSAPP_URL} icon={MessageCircle}>
            {agendaContent.tooLateAction}
          </Button>
        </div>
      )}

      {onCancel &&
        (appointment.canCancel ? (
          <div className="appointment-card__actions">
            <Button onClick={() => onCancel(appointment)}>{agendaContent.cancel}</Button>
          </div>
        ) : (
          <div className="appointment-card__actions appointment-card__late">
            <p>{agendaContent.tooLateToCancel}</p>
            <Button href={CLINIC_WHATSAPP_URL} icon={MessageCircle}>
              {agendaContent.tooLateAction}
            </Button>
          </div>
        ))}
    </GlowCard>
  )
}
