/*
 * Datas da clínica. Um dia de calendário é um texto "AAAA-MM-DD"; um instante vem da API em ISO
 * UTC. Tudo é mostrado em pt-BR no fuso da clínica, qualquer que seja o fuso do aparelho.
 */
export const CLINIC_TIME_ZONE = 'America/Fortaleza'

const LOCALE = 'pt-BR'

const dateTimeFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: CLINIC_TIME_ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const timeFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: CLINIC_TIME_ZONE,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})

const clinicDayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: CLINIC_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

// Dias de calendário são formatados em UTC ao meio-dia: nenhum fuso desloca o dia.
const headingFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'long',
})

const shortDayFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'UTC',
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

const monthShortFormat = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', month: 'short' })

const toUtcNoon = (dayKey) => new Date(`${dayKey}T12:00:00Z`)

function partsOf(format, date) {
  return Object.fromEntries(format.formatToParts(date).map(({ type, value }) => [type, value]))
}

/** "23/11/2026 às 18:40". */
export function formatDateTime(iso) {
  const parts = partsOf(dateTimeFormat, new Date(iso))

  return `${parts.day}/${parts.month}/${parts.year} às ${parts.hour}:${parts.minute}`
}

/** "23/11, 18:40" (quando o pedido chegou). */
export function formatDayMonthTime(iso) {
  const parts = partsOf(dateTimeFormat, new Date(iso))

  return `${parts.day}/${parts.month}, ${parts.hour}:${parts.minute}`
}

export const formatTime = (iso) => timeFormat.format(new Date(iso))

/** "09:00–10:00". */
export const formatTimeRange = (startIso, endIso) => `${formatTime(startIso)}–${formatTime(endIso)}`

/** Dia de hoje na clínica ("AAAA-MM-DD"). */
export const todayInClinic = (now = new Date()) => clinicDayFormat.format(now)

/** Dia local (na clínica) de um instante. */
export const dayKeyOf = (iso) => clinicDayFormat.format(new Date(iso))

export function addDays(dayKey, amount) {
  const date = toUtcNoon(dayKey)
  date.setUTCDate(date.getUTCDate() + amount)

  return date.toISOString().slice(0, 10)
}

/** A segunda-feira da semana do dia (a semana começa na segunda). */
export function startOfWeek(dayKey) {
  const sinceMonday = (toUtcNoon(dayKey).getUTCDay() + 6) % 7

  return addDays(dayKey, -sinceMonday)
}

/** Os 7 dias da semana do dia, de segunda a domingo. */
export function weekDays(dayKey) {
  const monday = startOfWeek(dayKey)

  return Array.from({ length: 7 }, (_, index) => addDays(monday, index))
}

/** "terça-feira, 24 de novembro". */
export const formatDayHeading = (dayKey) => headingFormat.format(toUtcNoon(dayKey))

/** "12/11" (dia e mês) de um dia "AAAA-MM-DD". */
export const formatDayMonth = (dayKey) => `${dayKey.slice(8, 10)}/${dayKey.slice(5, 7)}`

/** "ter., 24 de nov.". */
export const formatShortDay = (dayKey) => shortDayFormat.format(toUtcNoon(dayKey))

/** "23 a 29 de nov. de 2026" (e as formas com dois meses ou dois anos). */
export function formatWeekRange(mondayKey) {
  const sundayKey = addDays(mondayKey, 6)
  const [startYear, startMonth, startDay] = mondayKey.split('-').map(Number)
  const [endYear, endMonth, endDay] = sundayKey.split('-').map(Number)
  const startName = monthShortFormat.format(toUtcNoon(mondayKey))
  const endName = monthShortFormat.format(toUtcNoon(sundayKey))

  if (startYear !== endYear) {
    return `${startDay} de ${startName} de ${startYear} a ${endDay} de ${endName} de ${endYear}`
  }

  if (startMonth !== endMonth) {
    return `${startDay} de ${startName} a ${endDay} de ${endName} de ${endYear}`
  }

  return `${startDay} a ${endDay} de ${endName} de ${endYear}`
}

/** Primeira letra maiúscula. */
export const capitalizeFirst = (text) => text.charAt(0).toLocaleUpperCase(LOCALE) + text.slice(1)

const monthTitleFormat = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', month: 'long', year: 'numeric' })
const MONTH_FORMAT = /^\d{4}-(0[1-9]|1[0-2])$/

/** O mês de hoje na clínica ("AAAA-MM"). */
export const currentMonth = (now = new Date()) => todayInClinic(now).slice(0, 7)

/** Só vale "AAAA-MM" com mês de 01 a 12. */
export const isMonthKey = (text) => typeof text === 'string' && MONTH_FORMAT.test(text)

/** Soma meses a um "AAAA-MM" ("2026-12" + 1 = "2027-01"). */
export function shiftMonthKey(monthKey, amount) {
  const [year, month] = monthKey.split('-').map(Number)
  const index = year * 12 + (month - 1) + amount

  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`
}

/** "novembro de 2026". */
export const formatMonthTitle = (monthKey) => monthTitleFormat.format(toUtcNoon(`${monthKey}-01`))

/** "novembro": só o nome do mês, para frases como "Em outubro: 38". */
export const formatMonthName = (monthKey) => formatMonthTitle(monthKey).split(' ')[0]
