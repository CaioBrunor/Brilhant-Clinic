import { settingsContent } from '../content/settings.js'

/*
 * O horário de atendimento da semana (docs/painel-administrativo.md, 8.8). A API guarda períodos
 * `{ weekday, start: "HH:MM", end: "HH:MM" }`, com `weekday` 0 = domingo a 6 = sábado, e troca a
 * semana inteira de uma vez. Aqui cada dia vira um cartão com uma lista de períodos editáveis (hora
 * e minutos em campos separados, como o resto do painel). Estas funções são puras: o editor guarda o
 * estado e elas o transformam e conferem. A validação do servidor é a que vale.
 */
// A semana começa na segunda e termina no domingo, como a clínica a lê.
export const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]

const messages = settingsContent.hours.validation
// A API aceita até 60 períodos na semana, e "24:00" como fim (o dia inteiro, até a meia-noite).
export const MAX_PERIODS = 60
const END_OF_DAY_HOUR = '24'
let nextId = 0
const newId = () => `period-${(nextId += 1)}`

const emptyPeriod = () => ({ id: newId(), startHour: '', startMinute: '', endHour: '', endMinute: '' })

function periodFromApi({ start, end }) {
  const [startHour, startMinute] = start.split(':')
  const [endHour, endMinute] = end.split(':')

  return { id: newId(), startHour, startMinute, endHour, endMinute }
}

const minutesOf = (hour, minute) => Number(hour) * 60 + Number(minute)
const isComplete = (period) => [period.startHour, period.startMinute, period.endHour, period.endMinute].every((part) => part !== '')
const startOf = (period) => minutesOf(period.startHour, period.startMinute)
const endOf = (period) => minutesOf(period.endHour, period.endMinute)

/** Os sete dias (segunda a domingo), cada um com os períodos que a API mandou, por horário. */
export function daysFromApi(periods) {
  return WEEK_ORDER.map((weekday) => ({
    weekday,
    periods: periods
      .filter((period) => period.weekday === weekday)
      .sort((a, b) => a.start.localeCompare(b.start))
      .map(periodFromApi),
  }))
}

const pad = (value) => String(value).padStart(2, '0')

/** Os períodos no formato da API, por dia da semana (domingo = 0) e horário. */
export function periodsForApi(days) {
  return days
    .flatMap(({ weekday, periods }) =>
      periods.map((period) => ({
        weekday,
        start: `${pad(period.startHour)}:${pad(period.startMinute)}`,
        end: `${pad(period.endHour)}:${pad(period.endMinute)}`,
      })),
    )
    .sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start))
}

const mapDay = (days, weekday, change) => days.map((day) => (day.weekday === weekday ? { ...day, periods: change(day.periods) } : day))

/** Quantos períodos há na semana toda. */
export const countPeriods = (days) => days.reduce((total, { periods }) => total + periods.length, 0)

export const addPeriod = (days, weekday) => mapDay(days, weekday, (periods) => [...periods, emptyPeriod()])

export const removePeriod = (days, weekday, id) => mapDay(days, weekday, (periods) => periods.filter((period) => period.id !== id))

export const updatePeriod = (days, weekday, id, changes) =>
  mapDay(days, weekday, (periods) => periods.map((period) => (period.id === id ? { ...period, ...changes } : period)))

/**
 * Confere os dias e devolve o primeiro erro de cada um (`{ [weekday]: texto }`; vazio = tudo certo):
 * período incompleto, fim que não vem depois do início e períodos que se sobrepõem. Períodos que só
 * se encostam (um termina às 12:00 e o outro começa às 12:00) são aceitos.
 */
export function validateDays(days) {
  const errors = {}

  for (const { weekday, periods } of days) {
    if (periods.some((period) => !isComplete(period))) {
      errors[weekday] = messages.incomplete
    } else if (periods.some((period) => period.endHour === END_OF_DAY_HOUR && period.endMinute !== '00')) {
      errors[weekday] = messages.endOfDay
    } else if (periods.some((period) => endOf(period) <= startOf(period))) {
      errors[weekday] = messages.order
    } else {
      const sorted = [...periods].sort((a, b) => startOf(a) - startOf(b))

      if (sorted.some((period, index) => index > 0 && startOf(period) < endOf(sorted[index - 1]))) {
        errors[weekday] = messages.overlap
      }
    }
  }

  return errors
}
