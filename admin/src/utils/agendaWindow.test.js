import { describe, expect, it } from 'vitest'
import { agendaWindow, clampRange, isInsideWindow } from './agendaWindow.js'

const TODAY = '2026-11-24'

describe('agendaWindow', () => {
  it('a recepção vê de 60 dias atrás a 180 dias à frente', () => {
    expect(agendaWindow('RECEPTION', TODAY)).toEqual({ min: '2026-09-25', max: '2027-05-23' })
  })

  it('a proprietária não tem limite de datas', () => {
    expect(agendaWindow('OWNER', TODAY)).toBeNull()
  })
})

describe('isInsideWindow', () => {
  const window = agendaWindow('RECEPTION', TODAY)

  it('os extremos entram, um dia além não', () => {
    expect(isInsideWindow('2026-09-25', window)).toBe(true)
    expect(isInsideWindow('2027-05-23', window)).toBe(true)
    expect(isInsideWindow('2026-09-24', window)).toBe(false)
    expect(isInsideWindow('2027-05-24', window)).toBe(false)
  })

  it('sem janela (proprietária), tudo entra', () => {
    expect(isInsideWindow('2020-01-01', null)).toBe(true)
  })
})

describe('clampRange', () => {
  const window = agendaWindow('RECEPTION', TODAY)

  it('corta a semana que passa do limite, para a API não responder 403', () => {
    expect(clampRange({ from: '2026-09-21', to: '2026-09-27' }, window)).toEqual({
      from: '2026-09-25',
      to: '2026-09-27',
    })
    expect(clampRange({ from: '2027-05-17', to: '2027-05-23' }, window)).toEqual({
      from: '2027-05-17',
      to: '2027-05-23',
    })
    expect(clampRange({ from: '2027-05-20', to: '2027-05-26' }, window)).toEqual({
      from: '2027-05-20',
      to: '2027-05-23',
    })
  })

  it('intervalo todo fora da janela vira null (nada a pedir)', () => {
    expect(clampRange({ from: '2026-09-01', to: '2026-09-07' }, window)).toBeNull()
  })

  it('sem janela, devolve o intervalo como veio', () => {
    expect(clampRange({ from: '2020-01-01', to: '2020-01-07' }, null)).toEqual({
      from: '2020-01-01',
      to: '2020-01-07',
    })
  })
})
