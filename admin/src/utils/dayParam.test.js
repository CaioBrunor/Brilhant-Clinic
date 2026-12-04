import { describe, expect, it } from 'vitest'
import { agendaWindow } from './agendaWindow.js'
import { resolveDay } from './dayParam.js'

const TODAY = '2026-11-24'
const reception = agendaWindow('RECEPTION', TODAY)

describe('resolveDay', () => {
  it('sem parâmetro, vale hoje', () => {
    expect(resolveDay(null, TODAY, null)).toBe(TODAY)
  })

  it('aceita um dia real', () => {
    expect(resolveDay('2026-12-05', TODAY, null)).toBe('2026-12-05')
  })

  it.each(['amanhã', '2026-13-01', '2026-02-30', '24/11/2026', '2026-11-24<script>', ''])(
    'texto da barra de endereço que não é um dia real ("%s") volta a hoje',
    (text) => {
      expect(resolveDay(text, TODAY, null)).toBe(TODAY)
    },
  )

  it('a recepção é levada para dentro da janela: nunca pede uma data que a API recusaria', () => {
    expect(resolveDay('2020-01-01', TODAY, reception)).toBe('2026-09-25')
    expect(resolveDay('2030-01-01', TODAY, reception)).toBe('2027-05-23')
    expect(resolveDay('2026-12-05', TODAY, reception)).toBe('2026-12-05')
  })

  it('a proprietária pode ir a qualquer dia', () => {
    expect(resolveDay('2020-01-01', TODAY, null)).toBe('2020-01-01')
  })
})
