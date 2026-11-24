import { Button } from '../../../components/Button/Button.jsx'
import { FormNotice } from '../../../components/FormNotice/FormNotice.jsx'
import { ProfessionalCard } from '../../../components/ProfessionalCard/ProfessionalCard.jsx'
import { TimeSlots } from '../../../components/TimeSlots/TimeSlots.jsx'
import { schedulingContent } from '../../../content/scheduling.js'
import { capitalizeFirst, formatDayLabel } from '../../../utils/clinicDate.js'
import './SlotsSection.css'

const content = schedulingContent.slots

const SKELETON_SLOTS = 8

// `dates` nulo: a lista de dias ainda não chegou (ou falhou), então não há o que sugerir nem o
// que afirmar sobre "outros dias".
function Suggestions({ dates, onPickDate }) {
  if (dates === null) {
    return null
  }

  if (dates.length === 0) {
    return <p className="slots-section__suggest-empty">{content.suggestEmpty}</p>
  }

  return (
    <div className="slots-section__suggest">
      <p>{content.suggestIntro}</p>
      <ul className="slots-section__suggest-list" role="list">
        {dates.map((date) => (
          <li key={date}>
            <button className="slots-section__chip" type="button" onClick={() => onPickDate(date)}>
              {capitalizeFirst(formatDayLabel(date))}
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Reserva o espaço do card e dos horários enquanto a lista chega: a coluna não pula.
function SlotsSkeleton() {
  return (
    <div className="slots-section skeleton-group" aria-hidden="true">
      <span className="skeleton slots-section__skeleton-card" />
      <div className="slots-section__skeleton-grid">
        {Array.from({ length: SKELETON_SLOTS }, (_, index) => (
          <span key={index} className="skeleton slots-section__skeleton-slot" />
        ))}
      </div>
    </div>
  )
}

/**
 * Passo 3 do agendamento: a profissional e os horários do dia para o procedimento escolhido.
 * Só é montado com dia e procedimento escolhidos (antes disso o passo está travado). Cobre os
 * estados: carregando, erro, sem horário livre (com sugestão de outros dias) e a lista. A
 * disponibilidade é informativa; o servidor valida ao agendar.
 */
export function SlotsSection({
  slots,
  professionals,
  selectedStartsAt,
  onSelect,
  suggestedDates,
  onPickDate,
}) {
  if (slots.status === 'loading') {
    return (
      <>
        <output className="visually-hidden">{content.loading}</output>
        <SlotsSkeleton />
      </>
    )
  }

  if (slots.status === 'error') {
    return (
      <div className="slots-section">
        <FormNotice tone="error">{content.failed}</FormNotice>
        <Button onClick={slots.reload}>{schedulingContent.retry}</Button>
      </div>
    )
  }

  const noneFree = !slots.data.some((slot) => slot.available)

  return (
    <div className="slots-section">
      {noneFree && (
        <>
          <FormNotice tone="info">{content.noneToday}</FormNotice>
          <Suggestions dates={suggestedDates} onPickDate={onPickDate} />
        </>
      )}

      {professionals.map((professional) => {
        const professionalSlots = slots.data.filter((slot) => slot.professionalId === professional.id)

        return (
          <div key={professional.id} className="slots-section__professional">
            <ProfessionalCard name={professional.name} />
            {professionalSlots.length > 0 && (
              <TimeSlots
                slots={professionalSlots}
                selectedStartsAt={selectedStartsAt}
                onSelect={onSelect}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
