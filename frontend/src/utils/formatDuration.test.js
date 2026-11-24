import { describe, expect, it } from 'vitest'
import { formatDuration } from './formatDuration.js'

describe('formatDuration', () => {
  it.each([
    [60, '1 hora'],
    [120, '2 horas'],
    [180, '3 horas'],
    [90, '1 h 30 min'],
    [150, '2 h 30 min'],
    [45, '45 minutos'],
    [1, '1 minuto'],
  ])('formata %i minutos como "%s"', (minutes, expected) => {
    expect(formatDuration(minutes)).toBe(expected)
  })
})
