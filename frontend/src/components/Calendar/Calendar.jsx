import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { schedulingContent } from '../../content/scheduling.js'
import {
  addDays,
  buildMonthWeeks,
  capitalizeFirst,
  daysInMonth,
  formatDayLabel,
  formatMonthName,
  monthOf,
  shiftMonth,
  toDateKey,
} from '../../utils/clinicDate.js'
import './Calendar.css'

const content = schedulingContent.calendar

const sameMonth = (a, b) => a.year === b.year && a.month === b.month
const monthIndex = ({ year, month }) => year * 12 + month

// Dia pedido pelas teclas PageUp/PageDown: mesmo número do dia, ou o último do mês de destino.
function sameDayInMonth(dateKey, amount) {
  const target = shiftMonth(monthOf(dateKey), amount)
  const day = Math.min(Number(dateKey.slice(8)), daysInMonth(target))
  return toDateKey(target.year, target.month, day)
}

function nextFocusDate(dateKey, key, weekday) {
  switch (key) {
    case 'ArrowLeft':
      return addDays(dateKey, -1)
    case 'ArrowRight':
      return addDays(dateKey, 1)
    case 'ArrowUp':
      return addDays(dateKey, -7)
    case 'ArrowDown':
      return addDays(dateKey, 7)
    case 'Home':
      return addDays(dateKey, -weekday)
    case 'End':
      return addDays(dateKey, 6 - weekday)
    case 'PageUp':
      return sameDayInMonth(dateKey, -1)
    case 'PageDown':
      return sameDayInMonth(dateKey, 1)
    default:
      return null
  }
}

/**
 * Calendário do mês (domingo primeiro), com navegação por teclado como a grade do WAI-ARIA: um só dia entra na ordem
 * do Tab e as setas, Home, End, PageUp e PageDown movem o foco. Dias fora do período de
 * agendamento (de `today` a `maxDate`) são desabilitados e só apagados; dias dentro dele sem
 * horário livre ficam com aria-disabled, riscados e com "sem horários" no nome, para não
 * dependerem da cor. Enquanto os dias carregam, nenhum dia é dado como sem horário.
 *
 * `availableDates` é um Set com os dias com horário; null enquanto carrega ou se a consulta
 * falhou. `loading` (por padrão, `availableDates === null`) diz se ainda está carregando.
 */
export function Calendar({
  month,
  onMonthChange,
  selectedDate,
  onSelect,
  availableDates,
  loading = availableDates === null,
  today,
  maxDate,
}) {
  const titleId = useId()
  const gridRef = useRef(null)
  const pendingFocus = useRef(false)
  const [movedTo, setMovedTo] = useState(null)

  const minMonth = monthOf(today)
  const maxMonth = monthOf(maxDate)
  const inRange = (dateKey) => dateKey >= today && dateKey <= maxDate
  const weeks = buildMonthWeeks(month.year, month.month)
  const monthDays = weeks.flat().filter(Boolean)

  const tabbable =
    [movedTo, selectedDate].find((day) => day && monthDays.includes(day) && inRange(day)) ??
    monthDays.find(inRange)

  // Depois de mover o foco com o teclado (inclusive para outro mês), o botão novo recebe o foco.
  useEffect(() => {
    if (pendingFocus.current) {
      pendingFocus.current = false
      gridRef.current?.querySelector('button[tabindex="0"]')?.focus()
    }
  })

  function handleKeyDown(event, dateKey, weekday) {
    const target = nextFocusDate(dateKey, event.key, weekday)

    if (!target) {
      return
    }

    event.preventDefault()
    const clamped = target < today ? today : target > maxDate ? maxDate : target

    if (clamped === dateKey) {
      return
    }

    pendingFocus.current = true
    setMovedTo(clamped)

    if (!sameMonth(monthOf(clamped), month)) {
      onMonthChange(monthOf(clamped))
    }
  }

  return (
    <div className="calendar">
      <div className="calendar__header">
        <button
          className="calendar__nav"
          type="button"
          disabled={monthIndex(month) <= monthIndex(minMonth)}
          onClick={() => onMonthChange(shiftMonth(month, -1))}
        >
          <ChevronLeft aria-hidden="true" strokeWidth={1.5} />
          <span className="visually-hidden">{content.previousMonth}</span>
        </button>
        <h3 id={titleId} className="calendar__title" aria-live="polite">
          <span className="calendar__month">{capitalizeFirst(formatMonthName(month))}</span>{' '}
          {/* Os espaços são nós de texto à parte: assim o nome acessível é "Novembro de 2026". */}
          <span className="visually-hidden">de</span>{' '}
          <span className="calendar__year">{month.year}</span>
        </h3>
        <button
          className="calendar__nav"
          type="button"
          disabled={monthIndex(month) >= monthIndex(maxMonth)}
          onClick={() => onMonthChange(shiftMonth(month, 1))}
        >
          <ChevronRight aria-hidden="true" strokeWidth={1.5} />
          <span className="visually-hidden">{content.nextMonth}</span>
        </button>
      </div>

      <table
        ref={gridRef}
        className="calendar__grid"
        aria-labelledby={titleId}
        aria-busy={loading}
      >
        <thead>
          <tr>
            {content.weekdayShort.map((short, index) => (
              <th key={short} scope="col" abbr={content.weekdays[index]}>
                {short}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {weeks.map((week) => (
            <tr key={week.find(Boolean)}>
              {week.map((dateKey, weekday) => {
                if (!dateKey) {
                  return <td key={`vazio-${weekday}`} aria-hidden="true" />
                }

                const selectable = inRange(dateKey) && availableDates?.has(dateKey) === true
                const selected = dateKey === selectedDate
                const label = [
                  formatDayLabel(dateKey),
                  selected && content.selected,
                  inRange(dateKey) && !selectable && availableDates && content.unavailable,
                ]
                  .filter(Boolean)
                  .join(', ')

                return (
                  <td key={dateKey}>
                    <button
                      className="calendar__day"
                      type="button"
                      data-unavailable={
                        inRange(dateKey) && availableDates && !selectable ? 'true' : undefined
                      }
                      aria-label={label}
                      aria-pressed={selected}
                      aria-current={dateKey === today ? 'date' : undefined}
                      aria-disabled={selectable ? undefined : 'true'}
                      disabled={!inRange(dateKey)}
                      tabIndex={dateKey === tabbable ? 0 : -1}
                      onClick={() => selectable && onSelect(dateKey)}
                      onKeyDown={(event) => handleKeyDown(event, dateKey, weekday)}
                    >
                      {Number(dateKey.slice(8))}
                    </button>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>

      <p className="calendar__hint">
        {content.legend} {content.keyboardHint}
      </p>
    </div>
  )
}
