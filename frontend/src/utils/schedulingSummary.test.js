import { describe, expect, it } from 'vitest'
import { describeMissingChoices, stepStates } from './schedulingSummary.js'

describe('describeMissingChoices', () => {
  it('lista só o que falta, na ordem do fluxo', () => {
    expect(describeMissingChoices({ date: false, service: false, slot: false })).toBe(
      'Falta escolher: dia, procedimento e horário.',
    )
    expect(describeMissingChoices({ date: true, service: false, slot: false })).toBe(
      'Falta escolher: procedimento e horário.',
    )
    expect(describeMissingChoices({ date: false, service: true, slot: false })).toBe(
      'Falta escolher: dia e horário.',
    )
    expect(describeMissingChoices({ date: true, service: true, slot: false })).toBe(
      'Falta escolher: horário.',
    )
  })

  it('com regiões a escolher, a região entra entre o procedimento e o horário', () => {
    expect(
      describeMissingChoices({ date: false, service: false, slot: false, regionMissing: true }),
    ).toBe('Falta escolher: dia, procedimento, região e horário.')
    expect(
      describeMissingChoices({ date: true, service: true, slot: false, regionMissing: true }),
    ).toBe('Falta escolher: região e horário.')
    expect(
      describeMissingChoices({ date: true, service: true, slot: true, regionMissing: true }),
    ).toBe('Falta escolher: região.')
  })

  it('devolve null quando nada falta', () => {
    expect(describeMissingChoices({ date: true, service: true, slot: true })).toBeNull()
  })
})

describe('stepStates', () => {
  it('o primeiro passo sem escolha é o atual e o resto espera', () => {
    expect(stepStates({ date: false, service: false, slot: false })).toEqual(['current', 'todo', 'todo'])
    expect(stepStates({ date: true, service: false, slot: false })).toEqual(['done', 'current', 'todo'])
    expect(stepStates({ date: true, service: true, slot: false })).toEqual(['done', 'done', 'current'])
  })

  it('com tudo escolhido os três passos estão feitos', () => {
    expect(stepStates({ date: true, service: true, slot: true })).toEqual(['done', 'done', 'done'])
  })

  it('cada passo conta pela própria escolha, mesmo fora de ordem', () => {
    expect(stepStates({ date: false, service: true, slot: false })).toEqual(['current', 'done', 'todo'])
  })
})
