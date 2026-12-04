import { describe, expect, it } from 'vitest'
import { formatDuration } from './duration.js'

describe('formatDuration', () => {
  it.each([
    [15, '15 minutos'],
    [45, '45 minutos'],
    [60, '1 hora'],
    [90, '1 h 30 min'],
    [120, '2 horas'],
    [135, '2 h 15 min'],
  ])('%i minutos vira "%s"', (minutes, text) => {
    expect(formatDuration(minutes)).toBe(text)
  })
})
