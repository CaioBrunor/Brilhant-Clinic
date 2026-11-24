import { describe, expect, it } from 'vitest'
import {
  forgotPasswordSchema,
  loginSchema,
  passwordByteLength,
  profileSchema,
  registerSchema,
  resetPasswordSchema,
} from './authSchemas.js'

const validRegistration = {
  name: 'Maria Souza',
  email: 'maria@example.com',
  phone: '(83) 98808-1231',
  password: 'uma senha longa 123',
}

// Primeira mensagem de cada campo, como o React Hook Form mostra.
function messagesFor(schema, input) {
  const result = schema.safeParse(input)
  if (result.success) {
    return {}
  }
  const byField = {}
  for (const issue of result.error.issues) {
    byField[issue.path[0]] ??= issue.message
  }
  return byField
}

describe('passwordByteLength', () => {
  it('conta bytes em UTF-8, não caracteres', () => {
    expect(passwordByteLength('abc')).toBe(3)
    expect(passwordByteLength('é')).toBe(2)
    expect(passwordByteLength('😀')).toBe(4)
  })
})

describe('loginSchema', () => {
  it('aceita e-mail e senha preenchidos e apara o e-mail', () => {
    const result = loginSchema.safeParse({ email: '  maria@example.com ', password: 'x' })

    expect(result.success).toBe(true)
    expect(result.data.email).toBe('maria@example.com')
  })

  it('exige e-mail e senha', () => {
    expect(messagesFor(loginSchema, { email: '', password: '' })).toEqual({
      email: 'Informe seu e-mail.',
      password: 'Informe sua senha.',
    })
  })

  it('recusa e-mail mal formado', () => {
    expect(messagesFor(loginSchema, { email: 'maria@', password: 'x' }).email).toBe(
      'Informe um e-mail válido, como nome@exemplo.com.',
    )
  })

  it('não impõe o tamanho mínimo de senha do cadastro', () => {
    expect(loginSchema.safeParse({ email: 'maria@example.com', password: 'curta' }).success).toBe(true)
  })

  it('"Lembre de mim" é desmarcado por padrão e aceita true', () => {
    const base = { email: 'maria@example.com', password: 'x' }

    expect(loginSchema.parse(base).remember).toBe(false)
    expect(loginSchema.parse({ ...base, remember: true }).remember).toBe(true)
  })
})

describe('forgotPasswordSchema', () => {
  it('exige um e-mail válido', () => {
    expect(messagesFor(forgotPasswordSchema, { email: '' }).email).toBe('Informe seu e-mail.')
    expect(messagesFor(forgotPasswordSchema, { email: 'maria@' }).email).toBe(
      'Informe um e-mail válido, como nome@exemplo.com.',
    )
    expect(forgotPasswordSchema.parse({ email: ' maria@example.com ' }).email).toBe('maria@example.com')
  })
})

describe('resetPasswordSchema', () => {
  const valid = { code: '012345', password: 'uma senha longa 123' }

  it('aceita código de 6 dígitos (com zero à esquerda) e tira os espaços, inclusive do meio', () => {
    expect(resetPasswordSchema.parse({ ...valid, code: ' 012345 ' }).code).toBe('012345')
    expect(resetPasswordSchema.parse({ ...valid, code: '012 345' }).code).toBe('012345')
  })

  it.each([
    ['', 'Informe o código.'],
    ['12345', 'O código tem 6 dígitos.'],
    ['1234567', 'O código tem 6 dígitos.'],
    ['12a456', 'O código tem 6 dígitos.'],
  ])('recusa o código %j', (code, message) => {
    expect(messagesFor(resetPasswordSchema, { ...valid, code }).code).toBe(message)
  })

  it('aplica à senha nova as mesmas regras do cadastro', () => {
    expect(messagesFor(resetPasswordSchema, { ...valid, password: 'curta' }).password).toBe(
      'A senha deve ter pelo menos 10 caracteres.',
    )
    expect(messagesFor(resetPasswordSchema, { ...valid, password: 'é'.repeat(37) }).password).toBe(
      'Senha longa demais. Use menos caracteres (acentos e emojis contam mais).',
    )
  })
})

describe('registerSchema', () => {
  it('aceita um cadastro válido', () => {
    expect(registerSchema.safeParse(validRegistration).success).toBe(true)
  })

  it('exige todos os campos', () => {
    expect(messagesFor(registerSchema, { name: '', email: '', phone: '', password: '' })).toEqual({
      name: 'Informe seu nome.',
      email: 'Informe seu e-mail.',
      phone: 'Informe seu telefone.',
      password: 'Informe sua senha.',
    })
  })

  it('recusa nome só com espaços e nome com mais de 100 caracteres', () => {
    expect(messagesFor(registerSchema, { ...validRegistration, name: '   ' }).name).toBe(
      'Informe seu nome.',
    )
    expect(messagesFor(registerSchema, { ...validRegistration, name: 'a'.repeat(101) }).name).toBe(
      'O nome deve ter no máximo 100 caracteres.',
    )
  })

  it.each(['(83) 98808-1231', '83988081231', '+55 83 98808-1231', '55 83 98808-1231', '(83) 3322-1234'])(
    'aceita o telefone %s',
    (phone) => {
      expect(registerSchema.safeParse({ ...validRegistration, phone }).success).toBe(true)
    },
  )

  it.each(['98808-1231', '(83) 8808-1231', '(83) 98808-1231x', 'abc', '+1 83 98808-1231', '123'])(
    'recusa o telefone %s',
    (phone) => {
      expect(messagesFor(registerSchema, { ...validRegistration, phone }).phone).toBe(
        'Informe um telefone brasileiro válido, com DDD.',
      )
    },
  )

  it('recusa senha com menos de 10 caracteres', () => {
    expect(messagesFor(registerSchema, { ...validRegistration, password: '123456789' }).password).toBe(
      'A senha deve ter pelo menos 10 caracteres.',
    )
  })

  it('aceita senha de exatamente 10 caracteres e de exatamente 72 bytes', () => {
    expect(registerSchema.safeParse({ ...validRegistration, password: '1234567890' }).success).toBe(true)
    expect(registerSchema.safeParse({ ...validRegistration, password: 'a'.repeat(72) }).success).toBe(true)
    expect(registerSchema.safeParse({ ...validRegistration, password: 'é'.repeat(36) }).success).toBe(true)
  })

  it('recusa senha com mais de 72 bytes, mesmo com poucos caracteres (acentos)', () => {
    const password = 'é'.repeat(37)

    expect(Array.from(password)).toHaveLength(37)
    expect(passwordByteLength(password)).toBe(74)
    expect(messagesFor(registerSchema, { ...validRegistration, password }).password).toMatch(
      /Senha longa demais/,
    )
  })

  it('recusa senha com emojis acima de 72 bytes (19 emojis = 76 bytes)', () => {
    const password = '😀'.repeat(19)

    expect(messagesFor(registerSchema, { ...validRegistration, password }).password).toMatch(
      /Senha longa demais/,
    )
    expect(registerSchema.safeParse({ ...validRegistration, password: '😀'.repeat(18) }).success).toBe(
      true,
    )
  })

  it('conta cada emoji como um caractere no mínimo de 10', () => {
    expect(registerSchema.safeParse({ ...validRegistration, password: '😀'.repeat(10) }).success).toBe(
      true,
    )
  })

  it('recusa caractere NUL na senha', () => {
    expect(
      messagesFor(registerSchema, { ...validRegistration, password: 'senha-longa\u0000x' }).password,
    ).toBe('A senha contém um caractere não permitido.')
  })

  it('recusa senha igual ao e-mail ou ao nome', () => {
    expect(
      messagesFor(registerSchema, { ...validRegistration, password: 'MARIA@example.com' }).password,
    ).toBe('A senha não pode ser igual ao nome ou ao e-mail.')
    expect(
      messagesFor(registerSchema, { ...validRegistration, password: 'maria souza' }).password,
    ).toBe('A senha não pode ser igual ao nome ou ao e-mail.')
  })
})

describe('profileSchema', () => {
  it('aceita nome e telefone válidos, com ou sem formatação', () => {
    expect(profileSchema.safeParse({ name: 'Maria Souza', phone: '(83) 98808-1231' }).success).toBe(true)
    expect(profileSchema.safeParse({ name: 'Maria Souza', phone: '+5583988081231' }).success).toBe(true)
  })

  it('exige nome e telefone com as mesmas mensagens do cadastro', () => {
    expect(messagesFor(profileSchema, { name: ' ', phone: '' })).toEqual({
      name: 'Informe seu nome.',
      phone: 'Informe seu telefone.',
    })
    expect(messagesFor(profileSchema, { name: 'Maria', phone: '123' }).phone).toBe(
      'Informe um telefone brasileiro válido, com DDD.',
    )
  })
})
