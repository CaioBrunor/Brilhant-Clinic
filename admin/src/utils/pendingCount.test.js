import { describe, expect, it } from 'vitest'
import { badgeText, sumPending } from './pendingCount.js'

const counts = { requested: 3, pendingApproval: 2, awaitingOutcome: 4 }

describe('sumPending', () => {
  it('proprietária: pedidos + aguardando aprovação + sem resultado', () => {
    expect(sumPending('OWNER', counts)).toBe(9)
  })

  it('recepção: pedidos + sem resultado (os registros dela que esperam a proprietária não contam)', () => {
    expect(sumPending('RECEPTION', counts)).toBe(7)
  })
})

describe('badgeText', () => {
  it.each([
    [0, null],
    [3, '3'],
    [99, '99'],
    [100, '99+'],
    [250, '99+'],
  ])('%i vira %s (zero: sem pílula)', (count, text) => {
    expect(badgeText(count)).toBe(text)
  })
})
