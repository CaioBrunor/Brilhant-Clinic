import { Plus, Trash2, TriangleAlert } from 'lucide-react'
import { useId } from 'react'
import { settingsContent } from '../../content/settings.js'
import { Button } from '../Button/Button.jsx'
import { TimeField } from '../TimeField/TimeField.jsx'
import './DayHoursCard.css'

const content = settingsContent.hours

// Os campos de um período, ligados ao estado do editor (campos controlados).
const part = (period, name, onChange) => ({
  name: `${period.id}-${name}`,
  value: period[name],
  onChange: (event) => onChange(period.id, { [name]: event.target.value }),
})

/**
 * O cartão de um dia da semana no editor de horário (docs/design-painel-administrativo.md, 7.12): o
 * nome do dia, os períodos ("Das" e "Às", em horas e minutos de 15 em 15), "Remover período" em cada
 * um e "Adicionar período". Sem período, o dia está "Fechado" (dito por texto). O erro do dia
 * ("Os períodos não podem se sobrepor.") aparece no próprio cartão.
 */
export function DayHoursCard({ day, error, disabled, onAdd, onRemove, onChange }) {
  const errorId = useId()
  const name = content.dayNames[day.weekday]

  return (
    <li className="day-hours-card">
      <h3 className="day-hours-card__name">{name}</h3>

      {day.periods.length === 0 && <p className="day-hours-card__closed">{content.closed}</p>}

      {day.periods.map((period, index) => (
        <fieldset key={period.id} className="day-hours-card__period" aria-describedby={error ? errorId : undefined}>
          <legend className="visually-hidden">{content.periodLabel(name, index + 1)}</legend>
          <TimeField
            legend={content.from}
            hourProps={part(period, 'startHour', onChange)}
            minuteProps={part(period, 'startMinute', onChange)}
          />
          <TimeField
            legend={content.to}
            endOfDay
            hourProps={part(period, 'endHour', onChange)}
            minuteProps={part(period, 'endMinute', onChange)}
          />
          <Button
            variant="icon"
            icon={Trash2}
            disabled={disabled}
            aria-label={content.removeLabel(name, index + 1)}
            onClick={() => onRemove(period.id)}
          />
        </fieldset>
      ))}

      {error && (
        <p id={errorId} className="day-hours-card__error">
          <TriangleAlert className="day-hours-card__error-icon" aria-hidden="true" strokeWidth={1.75} />
          <span>{error}</span>
        </p>
      )}

      <div className="day-hours-card__add">
        <Button variant="ghost" icon={Plus} disabled={disabled} aria-label={content.addLabel(name)} onClick={onAdd}>
          {content.add}
        </Button>
      </div>
    </li>
  )
}
