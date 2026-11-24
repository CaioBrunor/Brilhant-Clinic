/*
 * Datas da clínica. Um dia de calendário é um texto "AAAA-MM-DD"; um instante vem da API em
 * ISO UTC. Tudo é mostrado em pt-BR no fuso da clínica, qualquer que seja o fuso do aparelho.
 */
export const CLINIC_TIME_ZONE = 'America/Fortaleza'

const LOCALE = 'pt-BR'

const timeFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: CLINIC_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const weekdayAndDateFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: CLINIC_TIME_ZONE,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

const dateBlockFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: CLINIC_TIME_ZONE,
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

const clinicDayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: CLINIC_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

// Dias de calendário são formatados em UTC ao meio-dia: nenhum fuso desloca o dia.
const calendarLongFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

const calendarDayFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

const monthNameFormat = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', month: 'long' })

const calendarShortFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

const monthTitleFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'UTC',
  month: 'long',
  year: 'numeric',
})

const pad = (value) => String(value).padStart(2, '0')

const toUtcNoon = (dateKey) => new Date(`${dateKey}T12:00:00Z`)

export const toDateKey = (year, month, day) => `${year}-${pad(month + 1)}-${pad(day)}`

/** Dia de hoje na clínica ("AAAA-MM-DD"). */
export function todayInClinic(now = new Date()) {
  return clinicDayFormat.format(now)
}

export function addDays(dateKey, amount) {
  const date = toUtcNoon(dateKey)
  date.setUTCDate(date.getUTCDate() + amount)
  return date.toISOString().slice(0, 10)
}

/** { year, month } do dia (mês de 0 a 11). */
export function monthOf(dateKey) {
  return { year: Number(dateKey.slice(0, 4)), month: Number(dateKey.slice(5, 7)) - 1 }
}

export function shiftMonth({ year, month }, amount) {
  const index = year * 12 + month + amount
  return { year: Math.floor(index / 12), month: index % 12 }
}

export function daysInMonth({ year, month }) {
  return new Date(Date.UTC(year, month + 1, 0)).getUTCDate()
}

/** Semanas do mês, domingo primeiro; células fora do mês são null. */
export function buildMonthWeeks(year, month) {
  const leading = new Date(Date.UTC(year, month, 1)).getUTCDay()
  const cells = [
    ...Array(leading).fill(null),
    ...Array.from({ length: daysInMonth({ year, month }) }, (_, index) =>
      toDateKey(year, month, index + 1),
    ),
  ]

  while (cells.length % 7 !== 0) {
    cells.push(null)
  }

  return Array.from({ length: cells.length / 7 }, (_, week) => cells.slice(week * 7, week * 7 + 7))
}

export const formatTime = (iso) => timeFormat.format(new Date(iso))

/** "sexta-feira, 20 de novembro", pelo fuso da clínica. */
export const formatWeekdayAndDate = (iso) => weekdayAndDateFormat.format(new Date(iso))

/** Partes curtas do dia de um instante ("qua", "25", "nov."), para o bloco de data dos cartões. */
export function formatDateBlock(iso) {
  const parts = Object.fromEntries(
    dateBlockFormat.formatToParts(new Date(iso)).map(({ type, value }) => [type, value]),
  )

  return { weekday: parts.weekday.replace('.', ''), day: parts.day, month: parts.month }
}

export const formatLongDate = (dateKey) => calendarLongFormat.format(toUtcNoon(dateKey))

export const formatDayLabel = (dateKey) => calendarDayFormat.format(toUtcNoon(dateKey))

/** "sex., 27 de nov.": o dia por extenso curto, para resumos de uma linha. */
export const formatShortDayLabel = (dateKey) => calendarShortFormat.format(toUtcNoon(dateKey))

/** "novembro": só o nome do mês. */
export const formatMonthName = ({ year, month }) =>
  monthNameFormat.format(new Date(Date.UTC(year, month, 1, 12)))

export const formatMonthTitle = ({ year, month }) =>
  monthTitleFormat.format(new Date(Date.UTC(year, month, 1, 12)))

/** Primeira letra maiúscula ("novembro de 2026" vira "Novembro de 2026"). */
export const capitalizeFirst = (text) => text.charAt(0).toLocaleUpperCase(LOCALE) + text.slice(1)
