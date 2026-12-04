import { describe, expect, it } from 'vitest'
import {
  accountPasswordSchema,
  codeOnlySchema,
  createLoginSchema,
  createSetupPasswordSchema,
  normalizeRecoveryCode,
  setupCodeSchema,
} from './authSchemas.js'

const issues = (result) => result.error.issues.map(({ path, message }) => ({ path: path.join('.'), message }))

describe('normalizeRecoveryCode', () => {
  it.each([
    ['abcde-fghjk', 'ABCDE-FGHJK'],
    ['  abcdefghjk ', 'ABCDE-FGHJK'],
    ['ABCDE FGHJK', 'ABCDE-FGHJK'],
  ])('"%s" vira "%s"', (typed, normalized) => {
    expect(normalizeRecoveryCode(typed)).toBe(normalized)
  })
})

describe('createLoginSchema', () => {
  const valid = { email: ' Maria@Clinica.test ', password: 'x', code: '123 456' }

  it('com o app: limpa o e-mail e os espaços do código', () => {
    const result = createLoginSchema(false).safeParse(valid)

    expect(result.success).toBe(true)
    expect(result.data).toEqual({ email: 'Maria@Clinica.test', password: 'x', code: '123456' })
  })

  it('com o app: exige 6 dígitos', () => {
    const result = createLoginSchema(false).safeParse({ ...valid, code: '12345' })

    expect(issues(result)).toEqual([{ path: 'code', message: 'O código tem 6 dígitos.' }])
  })

  it('com código de recuperação: aceita XXXXX-XXXXX e normaliza', () => {
    const result = createLoginSchema(true).safeParse({ ...valid, code: 'abcdefghjk' })

    expect(result.data.code).toBe('ABCDE-FGHJK')
  })

  it('com código de recuperação: recusa formato errado', () => {
    const result = createLoginSchema(true).safeParse({ ...valid, code: '123456' })

    expect(issues(result)[0].path).toBe('code')
  })

  it('pede e-mail válido e senha', () => {
    const result = createLoginSchema(false).safeParse({ email: 'sem-arroba', password: '', code: '123456' })

    expect(issues(result).map(({ path }) => path).sort()).toEqual(['email', 'password'])
  })
})

describe('createSetupPasswordSchema', () => {
  const schema = createSetupPasswordSchema({ name: 'Maria Souza', email: 'maria@clinica.test' })

  it('aceita uma senha boa com a confirmação igual', () => {
    expect(schema.safeParse({ password: 'senha-bem-longa', confirm: 'senha-bem-longa' }).success).toBe(true)
  })

  it('recusa menos de 10 caracteres', () => {
    expect(issues(schema.safeParse({ password: 'curta', confirm: 'curta' }))[0].path).toBe('password')
  })

  it('recusa mais de 72 bytes (o bcrypt só lê 72)', () => {
    const long = 'ç'.repeat(40)

    expect(issues(schema.safeParse({ password: long, confirm: long }))[0].path).toBe('password')
  })

  it('recusa caractere NUL', () => {
    const password = 'senha-bem\u0000longa'

    expect(issues(schema.safeParse({ password, confirm: password }))[0].path).toBe('password')
  })

  it('recusa senha igual ao nome ou ao e-mail', () => {
    expect(schema.safeParse({ password: 'Maria Souza  ', confirm: 'Maria Souza  ' }).success).toBe(false)
    expect(schema.safeParse({ password: 'maria@clinica.test', confirm: 'maria@clinica.test' }).success).toBe(false)
  })

  it('recusa confirmação diferente', () => {
    const result = schema.safeParse({ password: 'senha-bem-longa', confirm: 'senha-bem-longo' })

    expect(issues(result)).toEqual([{ path: 'confirm', message: 'As senhas não são iguais.' }])
  })
})

describe('códigos do app autenticador', () => {
  it('setupCodeSchema e codeOnlySchema tiram os espaços e exigem 6 dígitos', () => {
    expect(setupCodeSchema.safeParse({ code: '123 456' }).data).toEqual({ code: '123456' })
    expect(codeOnlySchema.safeParse({ code: '123 456' }).data).toEqual({ code: '123456' })
    expect(codeOnlySchema.safeParse({ code: '123-456' }).data).toEqual({ code: '123456' })
    expect(codeOnlySchema.safeParse({ code: 'abcdef' }).success).toBe(false)
    expect(codeOnlySchema.safeParse({ code: '' }).success).toBe(false)
  })
})

describe('accountPasswordSchema', () => {
  it('troca de senha: atual, nova (regras do cadastro) e código', () => {
    const ok = accountPasswordSchema.safeParse({
      currentPassword: 'antiga',
      newPassword: 'nova-senha-123',
      code: '654321',
    })

    expect(ok.success).toBe(true)
    expect(
      issues(accountPasswordSchema.safeParse({ currentPassword: '', newPassword: 'curta', code: '1' })).map(
        ({ path }) => path,
      ),
    ).toEqual(['currentPassword', 'newPassword', 'code'])
  })
})
