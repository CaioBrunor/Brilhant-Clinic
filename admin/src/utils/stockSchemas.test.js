import { describe, expect, it } from 'vitest'
import { buildItemChanges, stockItemSchema } from './stockSchemas.js'

const parse = (values) => stockItemSchema.safeParse({ active: true, ...values })

describe('stockItemSchema', () => {
  it('aceita um nome e tira os espaços das pontas', () => {
    expect(parse({ name: '  Toxina botulínica  ' }).data.name).toBe('Toxina botulínica')
  })

  it.each([[''], ['   ']])('recusa nome vazio (%j) com a mensagem clara', (name) => {
    expect(parse({ name }).error.issues[0].message).toBe('Digite o nome do item.')
  })

  it('aceita 80 caracteres e recusa 81', () => {
    expect(parse({ name: 'a'.repeat(80) }).success).toBe(true)
    expect(parse({ name: 'a'.repeat(81) }).error.issues[0].message).toBe('Use até 80 caracteres.')
  })
})

describe('buildItemChanges', () => {
  const item = { name: 'Luvas', active: true }

  it('sem mudança, nada a enviar', () => {
    expect(buildItemChanges({ name: 'Luvas', active: true }, item)).toEqual({})
  })

  it('manda só o que mudou', () => {
    expect(buildItemChanges({ name: 'Luvas M', active: true }, item)).toEqual({ name: 'Luvas M' })
    expect(buildItemChanges({ name: 'Luvas', active: false }, item)).toEqual({ active: false })
    expect(buildItemChanges({ name: 'Luvas M', active: false }, item)).toEqual({ name: 'Luvas M', active: false })
  })
})
