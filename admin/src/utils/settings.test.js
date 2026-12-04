import { describe, expect, it } from 'vitest'
import { categoryLabel } from './settings.js'

describe('categoryLabel', () => {
  it('traduz as categorias conhecidas', () => {
    expect(categoryLabel('DENTISTRY')).toBe('Odontologia')
    expect(categoryLabel('FACIAL_HARMONIZATION')).toBe('Harmonização facial')
  })

  it('uma categoria desconhecida nunca aparece como código', () => {
    expect(categoryLabel('NOVA_CATEGORIA')).toBe('Outra categoria')
    expect(categoryLabel('')).toBe('Outra categoria')
  })
})
