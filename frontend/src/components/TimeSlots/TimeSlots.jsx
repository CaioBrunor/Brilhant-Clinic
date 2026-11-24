import { Check } from 'lucide-react'
import { schedulingContent } from '../../content/scheduling.js'
import './TimeSlots.css'

const content = schedulingContent.slots

/**
 * Horários de um dia. Livre é um botão; o escolhido fica verde com um "check" e aria-pressed;
 * o ocupado fica cinza, desabilitado e traz o texto "ocupado": a cor nunca está sozinha.
 */
export function TimeSlots({ slots, selectedStartsAt, onSelect }) {
  return (
    <ul className="time-slots" role="list">
      {slots.map((slot) => {
        const selected = slot.startsAt === selectedStartsAt

        return (
          <li key={slot.startsAt}>
            <button
              className="time-slots__slot"
              type="button"
              aria-pressed={slot.available ? selected : undefined}
              disabled={!slot.available}
              data-state={slot.available ? (selected ? 'selected' : 'free') : 'busy'}
              onClick={() => onSelect(slot)}
            >
              {selected && <Check className="time-slots__check" aria-hidden="true" strokeWidth={2} />}
              <span className="time-slots__time">{slot.time}</span>
              {!slot.available && (
                <>
                  {' '}
                  <span className="time-slots__busy">{content.busy}</span>
                </>
              )}
            </button>
          </li>
        )
      })}
    </ul>
  )
}
