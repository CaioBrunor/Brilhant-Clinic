import { describe, expect, it } from 'vitest'
import { describeBlockDays, entriesByDay, mergeEntries, needsAction } from './agendaDay.js'

const appointment = (id, startsAt, status = 'CONFIRMED') => ({ id, startsAt, status })
const block = (id, startsAt, endsAt, allDay = false) => ({ id, startsAt, endsAt, allDay })

describe('entriesByDay', () => {
  const days = ['2026-11-23', '2026-11-24', '2026-11-25']

  it('põe cada consulta no dia local da clínica, em ordem de horário', () => {
    const result = entriesByDay(
      days,
      [
        appointment('b', '2026-11-24T17:00:00Z'),
        appointment('a', '2026-11-24T12:00:00Z'),
        // 01:00 UTC de 25/11 ainda é 22:00 de 24/11 na clínica.
        appointment('c', '2026-11-25T01:00:00Z'),
      ],
      [],
    )

    expect(result.get('2026-11-24').appointments.map(({ id }) => id)).toEqual(['a', 'b', 'c'])
    expect(result.get('2026-11-23').appointments).toEqual([])
    expect(result.get('2026-11-25').appointments).toEqual([])
  })

  it('ignora consultas de fora dos dias pedidos', () => {
    const result = entriesByDay(days, [appointment('x', '2026-12-10T12:00:00Z')], [])

    expect([...result.values()].every(({ appointments }) => appointments.length === 0)).toBe(true)
  })

  it('um bloqueio de vários dias aparece em cada dia que ele cobre', () => {
    // 24/11 00:00 até 26/11 00:00 (locais, UTC-3): cobre 24 e 25.
    const result = entriesByDay(days, [], [block('k', '2026-11-24T03:00:00Z', '2026-11-26T03:00:00Z', true)])

    expect(result.get('2026-11-23').blocks).toEqual([])
    expect(result.get('2026-11-24').blocks.map(({ id }) => id)).toEqual(['k'])
    expect(result.get('2026-11-25').blocks.map(({ id }) => id)).toEqual(['k'])
  })

  it('um bloqueio que termina à meia-noite não invade o dia seguinte', () => {
    const result = entriesByDay(days, [], [block('k', '2026-11-24T03:00:00Z', '2026-11-25T03:00:00Z', true)])

    expect(result.get('2026-11-24').blocks).toHaveLength(1)
    expect(result.get('2026-11-25').blocks).toHaveLength(0)
  })

  it('dia inteiro vem antes dos bloqueios por período', () => {
    const result = entriesByDay(
      days,
      [],
      [
        block('periodo', '2026-11-24T15:00:00Z', '2026-11-24T17:00:00Z'),
        block('inteiro', '2026-11-24T03:00:00Z', '2026-11-25T03:00:00Z', true),
      ],
    )

    expect(result.get('2026-11-24').blocks.map(({ id }) => id)).toEqual(['inteiro', 'periodo'])
  })
})

describe('needsAction', () => {
  const now = new Date('2026-11-24T15:00:00Z')

  it('pedido do site e registro aguardando aprovação pedem ação', () => {
    expect(needsAction({ status: 'REQUESTED', endsAt: '2026-11-30T12:00:00Z' }, now)).toBe(true)
    expect(needsAction({ status: 'PENDING_APPROVAL', endsAt: '2026-11-30T12:00:00Z' }, now)).toBe(true)
  })

  it('confirmada que já terminou (sem resultado) pede ação; a que ainda vai acontecer, não', () => {
    expect(needsAction({ status: 'CONFIRMED', endsAt: '2026-11-24T14:00:00Z' }, now)).toBe(true)
    expect(needsAction({ status: 'CONFIRMED', endsAt: '2026-11-24T16:00:00Z' }, now)).toBe(false)
  })

  it.each(['COMPLETED', 'NO_SHOW', 'CANCELLED', 'DECLINED'])('%s não pede ação', (status) => {
    expect(needsAction({ status, endsAt: '2026-11-20T12:00:00Z' }, now)).toBe(false)
  })
})

describe('mergeEntries', () => {
  it('dia inteiro primeiro; depois consultas e bloqueios juntos, por horário', () => {
    const items = mergeEntries({
      appointments: [appointment('a', '2026-11-24T12:00:00Z'), appointment('c', '2026-11-24T20:00:00Z')],
      blocks: [
        block('almoco', '2026-11-24T15:00:00Z', '2026-11-24T17:00:00Z'),
        block('feriado', '2026-11-24T03:00:00Z', '2026-11-25T03:00:00Z', true),
      ],
    })

    expect(items.map(({ key }) => key)).toEqual(['block-feriado', 'appointment-a', 'block-almoco', 'appointment-c'])
  })

  it('num empate de horário, o bloqueio vem antes da consulta', () => {
    const items = mergeEntries({
      appointments: [appointment('a', '2026-11-24T12:00:00Z')],
      blocks: [block('k', '2026-11-24T12:00:00Z', '2026-11-24T13:00:00Z')],
    })

    expect(items.map(({ type }) => type)).toEqual(['block', 'appointment'])
  })

  it('dia vazio devolve lista vazia', () => {
    expect(mergeEntries({ appointments: [], blocks: [] })).toEqual([])
  })
})

describe('describeBlockDays', () => {
  it('um dia só', () => {
    expect(describeBlockDays(block('k', '2026-11-24T15:00:00Z', '2026-11-24T17:00:00Z'))).toBe('ter., 24 de nov.')
  })

  it('vários dias (o fim à meia-noite não conta o dia seguinte)', () => {
    expect(describeBlockDays(block('k', '2026-11-24T03:00:00Z', '2026-11-27T03:00:00Z', true))).toBe('ter., 24 de nov. a qui., 26 de nov.')
  })
})
