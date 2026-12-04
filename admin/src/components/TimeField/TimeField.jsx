import { TriangleAlert } from 'lucide-react'
import { useId } from 'react'
import { timeContent } from '../../content/agenda.js'
import './TimeField.css'

const HOURS = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'))
// O fim de um período pode ser "24:00" (a meia-noite): só no campo "Às" do horário de atendimento.
const END_OF_DAY_HOUR = '24'
const MINUTES = ['00', '15', '30', '45']

/**
 * Horário em dois campos nativos, "Hora" (00 a 23) e "Minutos" (de 15 em 15), dentro de um
 * `<fieldset>` com `<legend>` (docs/design-painel-administrativo.md, 6.3). Não usa `type="time"`:
 * no iPhone ele ignora o passo de 15 minutos, e a API só aceita múltiplos de 15.
 * `hourProps` e `minuteProps` vão para os dois <select> (por exemplo, o `register` do formulário).
 * `endOfDay` acrescenta a hora 24 (fim do dia, "24:00"), para o fim de um período de atendimento.
 */
export function TimeField({ legend, hourProps, minuteProps, error, endOfDay = false }) {
  const id = useId()
  const errorId = `${id}-error`
  const hours = endOfDay ? [...HOURS, END_OF_DAY_HOUR] : HOURS

  return (
    <fieldset className="time-field" aria-describedby={error ? errorId : undefined}>
      <legend className="time-field__legend">{legend}</legend>
      <div className="time-field__selects">
        <label className="time-field__part">
          <span className="visually-hidden">{timeContent.hour}</span>
          <select className="time-field__select" aria-invalid={error ? 'true' : undefined} {...hourProps}>
            <option value="">{timeContent.hour}</option>
            {hours.map((hour) => (
              <option key={hour} value={hour}>
                {hour}
              </option>
            ))}
          </select>
        </label>
        <span className="time-field__colon" aria-hidden="true">
          :
        </span>
        <label className="time-field__part">
          <span className="visually-hidden">{timeContent.minutes}</span>
          <select className="time-field__select" aria-invalid={error ? 'true' : undefined} {...minuteProps}>
            <option value="">{timeContent.minutes}</option>
            {MINUTES.map((minute) => (
              <option key={minute} value={minute}>
                {minute}
              </option>
            ))}
          </select>
        </label>
      </div>
      {error && (
        <p id={errorId} className="time-field__error">
          <TriangleAlert className="time-field__error-icon" aria-hidden="true" strokeWidth={1.75} />
          <span>{error}</span>
        </p>
      )}
    </fieldset>
  )
}
