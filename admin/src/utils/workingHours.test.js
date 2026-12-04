import { describe, expect, it } from 'vitest'
import { addPeriod, countPeriods, daysFromApi, MAX_PERIODS, periodsForApi, removePeriod, updatePeriod, validateDays, WEEK_ORDER } from './workingHours.js'

const api = [
  { weekday: 1, start: '09:00', end: '12:00' },
  { weekday: 1, start: '14:00', end: '19:00' },
  { weekday: 6, start: '09:00', end: '13:00' },
]

describe('daysFromApi', () => {
  it('agrupa os períodos por dia, ordenados, e todo dia da semana existe (segunda a domingo)', () => {
    const days = daysFromApi([{ weekday: 1, start: '14:00', end: '19:00' }, { weekday: 1, start: '09:00', end: '12:00' }])

    expect(days.map(({ weekday }) => weekday)).toEqual(WEEK_ORDER)
    expect(WEEK_ORDER).toEqual([1, 2, 3, 4, 5, 6, 0])
    expect(days[0].periods.map((p) => `${p.startHour}:${p.startMinute}-${p.endHour}:${p.endMinute}`)).toEqual(['09:00-12:00', '14:00-19:00'])
    expect(days[1].periods).toEqual([])
    expect(days[6].periods).toEqual([])
  })
})

describe('periodsForApi', () => {
  it('volta ao formato da API, "HH:MM", com o dia 0 = domingo', () => {
    expect(periodsForApi(daysFromApi(api))).toEqual([
      { weekday: 1, start: '09:00', end: '12:00' },
      { weekday: 1, start: '14:00', end: '19:00' },
      { weekday: 6, start: '09:00', end: '13:00' },
    ])
  })

  it('o que a API mandou vai e volta sem mudar', () => {
    expect(periodsForApi(daysFromApi([]))).toEqual([])
  })
})

describe('editar os dias', () => {
  const days = daysFromApi(api)

  it('addPeriod acrescenta um período vazio ao dia, sem mexer nos outros', () => {
    const next = addPeriod(days, 2)

    expect(next.find((d) => d.weekday === 2).periods).toHaveLength(1)
    expect(next.find((d) => d.weekday === 2).periods[0]).toMatchObject({ startHour: '', startMinute: '', endHour: '', endMinute: '' })
    expect(next.find((d) => d.weekday === 1).periods).toHaveLength(2)
    expect(days.find((d) => d.weekday === 2).periods).toHaveLength(0)
  })

  it('cada período novo tem um id próprio', () => {
    const next = addPeriod(addPeriod(days, 2), 2)
    const [a, b] = next.find((d) => d.weekday === 2).periods

    expect(a.id).not.toBe(b.id)
  })

  it('removePeriod tira só aquele período', () => {
    const target = days[0].periods[0]
    const next = removePeriod(days, 1, target.id)

    expect(next[0].periods.map((p) => p.startHour)).toEqual(['14'])
  })

  it('updatePeriod muda um campo de um período', () => {
    const target = days[0].periods[0]
    const next = updatePeriod(days, 1, target.id, { endHour: '11' })

    expect(next[0].periods[0].endHour).toBe('11')
    expect(next[0].periods[1].endHour).toBe('19')
  })
})

describe('fim do dia (24:00)', () => {
  it('a API aceita "24:00" como fim: vai e volta sem mudar', () => {
    const periods = [{ weekday: 1, start: '14:00', end: '24:00' }]
    const days = daysFromApi(periods)

    expect(days[0].periods[0]).toMatchObject({ endHour: '24', endMinute: '00' })
    expect(periodsForApi(days)).toEqual(periods)
    expect(validateDays(days)).toEqual({})
  })

  it('24 só vale com 00 nos minutos', () => {
    expect(validateDays(daysFromApi([{ weekday: 2, start: '14:00', end: '24:15' }]))).toEqual({ 2: 'Às 24 só vale 24:00. Escolha 00 nos minutos.' })
  })

  it('o período que termina às 24:00 não se sobrepõe ao do dia seguinte (é outro dia)', () => {
    expect(validateDays(daysFromApi([{ weekday: 1, start: '14:00', end: '24:00' }, { weekday: 2, start: '00:00', end: '12:00' }]))).toEqual({})
  })
})

describe('limite de períodos na semana', () => {
  it('a API aceita até 60 períodos', () => {
    expect(MAX_PERIODS).toBe(60)
  })

  it('countPeriods soma os períodos de todos os dias', () => {
    expect(countPeriods(daysFromApi([{ weekday: 1, start: '09:00', end: '12:00' }, { weekday: 1, start: '14:00', end: '19:00' }, { weekday: 6, start: '09:00', end: '13:00' }]))).toBe(3)
    expect(countPeriods(daysFromApi([]))).toBe(0)
  })
})

describe('validateDays', () => {
  const withPeriods = (periods) => daysFromApi(periods)

  it('horário correto: sem erro', () => {
    expect(validateDays(daysFromApi(api))).toEqual({})
  })

  it('dia sem períodos (fechado) é válido', () => {
    expect(validateDays(daysFromApi([]))).toEqual({})
  })

  it('período incompleto: pede hora e minutos', () => {
    expect(validateDays(addPeriod(daysFromApi([]), 3))).toEqual({ 3: 'Escolha a hora e os minutos de cada período.' })
  })

  it('fim igual ou antes do início', () => {
    expect(validateDays(withPeriods([{ weekday: 2, start: '10:00', end: '10:00' }]))).toEqual({ 2: 'O fim precisa ser depois do início.' })
    expect(validateDays(withPeriods([{ weekday: 2, start: '10:00', end: '09:00' }]))).toEqual({ 2: 'O fim precisa ser depois do início.' })
  })

  it('períodos que se sobrepõem', () => {
    expect(validateDays(withPeriods([{ weekday: 4, start: '09:00', end: '12:00' }, { weekday: 4, start: '11:45', end: '14:00' }]))).toEqual({
      4: 'Os períodos não podem se sobrepor.',
    })
  })

  it('períodos que só se encostam (12:00 e 12:00) não se sobrepõem', () => {
    expect(validateDays(withPeriods([{ weekday: 4, start: '09:00', end: '12:00' }, { weekday: 4, start: '12:00', end: '14:00' }]))).toEqual({})
  })

  it('o erro é por dia: só os dias com problema aparecem', () => {
    const errors = validateDays(withPeriods([{ weekday: 1, start: '09:00', end: '08:00' }, { weekday: 3, start: '09:00', end: '12:00' }]))

    expect(Object.keys(errors)).toEqual(['1'])
  })
})
