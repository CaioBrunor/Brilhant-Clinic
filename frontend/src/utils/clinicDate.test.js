import { describe, expect, it } from 'vitest'
import {
  addDays,
  capitalizeFirst,
  buildMonthWeeks,
  formatDateBlock,
  formatDayLabel,
  formatLongDate,
  formatMonthName,
  formatMonthTitle,
  formatShortDayLabel,
  formatTime,
  formatWeekdayAndDate,
  monthOf,
  shiftMonth,
  todayInClinic,
} from './clinicDate.js'

describe('todayInClinic', () => {
  it('usa o dia do fuso da clínica, não o do UTC', () => {
    // 01:30 UTC de 19/11 ainda é 22:30 de 18/11 em Fortaleza (UTC-3).
    expect(todayInClinic(new Date('2026-11-19T01:30:00Z'))).toBe('2026-11-18')
    expect(todayInClinic(new Date('2026-11-19T03:00:00Z'))).toBe('2026-11-19')
  })
})

describe('addDays', () => {
  it('atravessa virada de mês e de ano', () => {
    expect(addDays('2026-11-30', 1)).toBe('2026-12-01')
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
})

describe('buildMonthWeeks', () => {
  it('começa no domingo e preenche com null fora do mês', () => {
    const weeks = buildMonthWeeks(2026, 10) // novembro de 2026 começa num domingo

    expect(weeks[0][0]).toBe('2026-11-01')
    expect(weeks.at(-1).at(-1)).toBeNull()
    expect(weeks.flat().filter(Boolean)).toHaveLength(30)
    expect(weeks.every((week) => week.length === 7)).toBe(true)
  })

  it('deixa vazios os dias antes do primeiro dia do mês', () => {
    const weeks = buildMonthWeeks(2026, 11) // dezembro de 2026 começa numa terça

    expect(weeks[0].slice(0, 2)).toEqual([null, null])
    expect(weeks[0][2]).toBe('2026-12-01')
  })
})

describe('monthOf e shiftMonth', () => {
  it('lê o mês de uma data e navega entre anos', () => {
    expect(monthOf('2026-12-15')).toEqual({ year: 2026, month: 11 })
    expect(shiftMonth({ year: 2026, month: 11 }, 1)).toEqual({ year: 2027, month: 0 })
    expect(shiftMonth({ year: 2026, month: 0 }, -1)).toEqual({ year: 2025, month: 11 })
  })
})

describe('formatação em pt-BR no fuso da clínica', () => {
  it('formata o horário de um instante UTC', () => {
    expect(formatTime('2026-11-20T17:00:00.000Z')).toBe('14:00')
  })

  it('formata o dia pelo fuso da clínica', () => {
    expect(formatWeekdayAndDate('2026-11-21T01:00:00.000Z')).toBe('sexta-feira, 20 de novembro')
  })

  it('formata datas de calendário sem deslocar o dia', () => {
    expect(formatLongDate('2026-11-18')).toBe('quarta-feira, 18 de novembro de 2026')
    expect(formatDayLabel('2026-11-18')).toBe('quarta-feira, 18 de novembro')
    expect(formatMonthTitle({ year: 2026, month: 10 })).toBe('novembro de 2026')
  })

  it('devolve só o nome do mês, para o título do calendário em duas partes', () => {
    expect(formatMonthName({ year: 2026, month: 10 })).toBe('novembro')
    expect(formatMonthName({ year: 2027, month: 2 })).toBe('março')
  })

  it('separa dia da semana, número e mês de um instante, pelo fuso da clínica', () => {
    // 02:00 UTC de 26/11 ainda é 23:00 de 25/11 em Fortaleza.
    expect(formatDateBlock('2026-11-26T02:00:00.000Z')).toEqual({
      weekday: 'qua',
      day: '25',
      month: 'nov.',
    })
  })

  it('abrevia o dia da semana e o mês para o resumo da escolha', () => {
    expect(formatShortDayLabel('2026-11-27')).toBe('sex., 27 de nov.')
    expect(formatShortDayLabel('2026-12-01')).toBe('ter., 1 de dez.')
  })
})

describe('capitalizeFirst', () => {
  it('muda só a primeira letra', () => {
    expect(capitalizeFirst('novembro de 2026')).toBe('Novembro de 2026')
    expect(capitalizeFirst('')).toBe('')
  })
})
