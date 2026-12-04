import { describe, expect, it } from 'vitest'
import { inviteSchema } from './teamSchemas.js'

const valid = { name: 'Maria Souza', email: 'maria@clinica.test', code: '123456' }
const parse = (overrides) => inviteSchema.safeParse({ ...valid, ...overrides })
const firstMessage = (result) => result.error.issues[0].message

describe('inviteSchema', () => {
  it('aceita nome, e-mail e código; tira os espaços das pontas e do código', () => {
    const result = parse({ name: '  Maria Souza ', email: ' maria@clinica.test ', code: '123 456' })

    expect(result.data).toEqual(valid)
  })

  it.each([[''], ['   ']])('recusa nome vazio (%j)', (name) => {
    expect(firstMessage(parse({ name }))).toBe('Informe o nome.')
  })

  it('recusa nome com mais de 100 caracteres (o limite da API)', () => {
    expect(parse({ name: 'a'.repeat(100) }).success).toBe(true)
    expect(firstMessage(parse({ name: 'a'.repeat(101) }))).toBe('Use até 100 caracteres.')
  })

  it('recusa e-mail vazio e e-mail inválido, com mensagens diferentes', () => {
    expect(firstMessage(parse({ email: '' }))).toBe('Informe o e-mail.')
    expect(firstMessage(parse({ email: 'maria@' }))).toBe('Digite um e-mail válido, como nome@exemplo.com.')
  })

  it.each([
    ['', 'Informe o código.'],
    ['12345', 'O código tem 6 dígitos.'],
    ['1234567', 'O código tem 6 dígitos.'],
    ['12a456', 'O código tem 6 dígitos.'],
    ['ABCDE-FGHJK', 'O código tem 6 dígitos.'],
  ])('recusa o código %j', (code, message) => {
    expect(firstMessage(parse({ code }))).toBe(message)
  })
})
