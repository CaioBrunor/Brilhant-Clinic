import { describe, expect, it } from 'vitest'
import { describeStatus } from './stock.js'

const event = (kind, occurredAt) => ({ id: 'e1', kind, occurredAt })

describe('describeStatus', () => {
  it('em falta: "Em falta desde 12/11"', () => {
    expect(describeStatus({ status: 'OUT', lastEvent: event('RAN_OUT', '2026-11-12T15:00:00.000Z') })).toBe('Em falta desde 12/11')
  })

  it('reposto: "Reposto em 05/11"', () => {
    expect(describeStatus({ status: 'IN_STOCK', lastEvent: event('RESTOCKED', '2026-11-05T15:00:00.000Z') })).toBe('Reposto em 05/11')
  })

  it('sem registro', () => {
    expect(describeStatus({ status: 'NO_RECORD', lastEvent: null })).toBe('Sem registro')
  })

  it('o dia é o da clínica (America/Fortaleza), não o do UTC: 01:00 UTC ainda é o dia anterior', () => {
    expect(describeStatus({ status: 'OUT', lastEvent: event('RAN_OUT', '2026-11-13T01:00:00.000Z') })).toBe('Em falta desde 12/11')
  })
})
