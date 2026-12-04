import { describe, expect, it } from 'vitest'
import {
  addDays,
  capitalizeFirst,
  currentMonth,
  dayKeyOf,
  formatDateTime,
  formatDayHeading,
  formatDayMonthTime,
  formatShortDay,
  formatDayMonth,
  formatMonthName,
  formatMonthTitle,
  formatTime,
  formatTimeRange,
  formatWeekRange,
  isMonthKey,
  shiftMonthKey,
  startOfWeek,
  todayInClinic,
  weekDays,
} from './clinicDate.js'

describe('formatDateTime', () => {
  it('mostra data e hora no fuso da clínica (UTC-3), não no do aparelho', () => {
    expect(formatDateTime('2026-11-23T21:40:00.000Z')).toBe('23/11/2026 às 18:40')
  })

  it('a virada do dia vale no fuso da clínica', () => {
    expect(formatDateTime('2026-12-01T01:05:00.000Z')).toBe('30/11/2026 às 22:05')
  })
})

describe('dia da clínica', () => {
  it('todayInClinic usa o fuso da clínica: 01:00 UTC ainda é o dia anterior', () => {
    expect(todayInClinic(new Date('2026-12-01T01:00:00Z'))).toBe('2026-11-30')
    expect(todayInClinic(new Date('2026-12-01T03:00:00Z'))).toBe('2026-12-01')
  })

  it('dayKeyOf devolve o dia local de um instante', () => {
    expect(dayKeyOf('2026-11-30T22:00:00-03:00')).toBe('2026-11-30')
    expect(dayKeyOf('2026-12-01T01:00:00Z')).toBe('2026-11-30')
  })

  it('addDays atravessa mês e ano', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
    expect(addDays('2026-11-24', 180)).toBe('2027-05-23')
  })

  it('a semana começa na segunda', () => {
    expect(startOfWeek('2026-11-24')).toBe('2026-11-23')
    expect(startOfWeek('2026-11-23')).toBe('2026-11-23')
    expect(startOfWeek('2026-11-29')).toBe('2026-11-23')
    expect(startOfWeek('2026-11-30')).toBe('2026-11-30')
  })

  it('weekDays traz os 7 dias, de segunda a domingo', () => {
    expect(weekDays('2026-11-26')).toEqual([
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
      '2026-11-27',
      '2026-11-28',
      '2026-11-29',
    ])
  })
})

describe('formatos de tela', () => {
  it('horas em 24 h, com travessão no intervalo', () => {
    expect(formatTime('2026-11-24T12:00:00.000Z')).toBe('09:00')
    expect(formatTimeRange('2026-11-24T12:00:00.000Z', '2026-11-24T13:00:00.000Z')).toBe('09:00–10:00')
  })

  it('cabeçalho do dia por extenso e dia curto em linhas', () => {
    expect(formatDayHeading('2026-11-24')).toBe('terça-feira, 24 de novembro')
    expect(formatShortDay('2026-11-24')).toBe('ter., 24 de nov.')
  })

  it('"23/11, 18:40" para o recebimento do pedido', () => {
    expect(formatDayMonthTime('2026-11-23T21:40:00.000Z')).toBe('23/11, 18:40')
  })

  it('semana no mesmo mês, entre meses e entre anos', () => {
    expect(formatWeekRange('2026-11-23')).toBe('23 a 29 de nov. de 2026')
    expect(formatWeekRange('2026-10-26')).toBe('26 de out. a 1 de nov. de 2026')
    expect(formatWeekRange('2026-12-28')).toBe('28 de dez. de 2026 a 3 de jan. de 2027')
  })

  it('capitalizeFirst', () => {
    expect(capitalizeFirst('terça-feira')).toBe('Terça-feira')
  })
})

describe('meses', () => {
  it('currentMonth usa o fuso da clínica: 01:00 UTC de 1º de dezembro ainda é novembro', () => {
    expect(currentMonth(new Date('2026-12-01T01:00:00Z'))).toBe('2026-11')
    expect(currentMonth(new Date('2026-12-01T03:00:00Z'))).toBe('2026-12')
  })

  it('isMonthKey só aceita AAAA-MM com mês de 01 a 12', () => {
    expect(isMonthKey('2026-11')).toBe(true)
    expect(isMonthKey('2026-13')).toBe(false)
    expect(isMonthKey('2026-00')).toBe(false)
    expect(isMonthKey('2026-1')).toBe(false)
    expect(isMonthKey('novembro')).toBe(false)
    expect(isMonthKey(null)).toBe(false)
  })

  it('shiftMonthKey atravessa o ano', () => {
    expect(shiftMonthKey('2026-12', 1)).toBe('2027-01')
    expect(shiftMonthKey('2027-01', -1)).toBe('2026-12')
    expect(shiftMonthKey('2026-11', -11)).toBe('2025-12')
  })

  it('formatDayMonth: "12/11"', () => {
    expect(formatDayMonth('2026-11-12')).toBe('12/11')
  })

  it('formatMonthName: só o nome do mês, para "Em outubro: 38"', () => {
    expect(formatMonthName('2026-10')).toBe('outubro')
  })

  it('formatMonthTitle: "novembro de 2026"', () => {
    expect(formatMonthTitle('2026-11')).toBe('novembro de 2026')
  })
})
