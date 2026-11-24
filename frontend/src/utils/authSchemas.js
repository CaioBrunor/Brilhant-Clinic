import { z } from 'zod'
import { authContent } from '../content/auth.js'

/*
 * Validação de usabilidade dos formulários. A do servidor é a que vale
 * (backend/src/modules/auth/auth.validator.js); estas regras a espelham para dar resposta rápida.
 */
const messages = authContent.validation

const PASSWORD_MIN_CHARS = 10
const PASSWORD_MAX_BYTES = 72

// DDD (2 dígitos, sem zero) + celular (9 e mais 8 dígitos) ou fixo (2 a 5 e mais 7 dígitos).
const NATIONAL_PHONE = /^[1-9][1-9](?:9\d{8}|[2-5]\d{7})$/

/** Tamanho da senha em bytes (UTF-8): o bcrypt do servidor só lê os 72 primeiros. */
export function passwordByteLength(password) {
  return new TextEncoder().encode(password).length
}

function isBrazilianPhone(value) {
  const text = value.trim()

  if (!/^\+?[\d\s().-]+$/.test(text)) {
    return false
  }

  let digits = text.replace(/\D/g, '')

  if (text.startsWith('+')) {
    if (!digits.startsWith('55')) {
      return false
    }
    digits = digits.slice(2)
  } else if ((digits.length === 12 || digits.length === 13) && digits.startsWith('55')) {
    digits = digits.slice(2)
  }

  // Zero de discagem interurbana antes do DDD.
  if (digits.startsWith('0')) {
    digits = digits.slice(1)
  }

  return NATIONAL_PHONE.test(digits)
}

const email = z
  .string()
  .trim()
  .min(1, messages.emailRequired)
  .max(254, messages.emailTooLong)
  .pipe(z.email(messages.emailInvalid))

export const loginSchema = z.object({
  email,
  password: z.string().min(1, messages.passwordRequired),
  remember: z.boolean().default(false),
})

/** Senha nova (cadastro e recuperação): de 10 caracteres a 72 bytes, sem NUL. */
const newPassword = z
  .string()
  .min(1, messages.passwordRequired)
  .refine((value) => Array.from(value).length >= PASSWORD_MIN_CHARS, messages.passwordTooShort)
  .refine((value) => passwordByteLength(value) <= PASSWORD_MAX_BYTES, messages.passwordTooLong)
  .refine((value) => !value.includes('\u0000'), messages.passwordForbiddenChar)

/** Recuperação de senha, passo 1: o e-mail que recebe o código. */
export const forgotPasswordSchema = z.object({ email })

/**
 * Recuperação de senha, passo 2: o código de 6 dígitos e a senha nova. Os espaços do código
 * saem antes da validação (um código colado como "123 456" vale).
 */
export const resetPasswordSchema = z.object({
  code: z
    .string()
    .transform((value) => value.replace(/\s/g, ''))
    .pipe(z.string().min(1, messages.codeRequired).regex(/^\d{6}$/, messages.codeInvalid)),
  password: newPassword,
})

const name = z.string().trim().min(1, messages.nameRequired).max(100, messages.nameTooLong)

const phone = z
  .string()
  .trim()
  .min(1, messages.phoneRequired)
  .refine(isBrazilianPhone, messages.phoneInvalid)

/** Perfil: só nome e telefone mudam; o e-mail não é editável. */
export const profileSchema = z.object({ name, phone })

export const registerSchema = z
  .object({
    name,
    email,
    phone,
    password: newPassword,
  })
  .superRefine((data, context) => {
    const password = data.password.trim().toLowerCase()

    if (password === data.email.toLowerCase() || password === data.name.toLowerCase()) {
      context.addIssue({
        code: 'custom',
        path: ['password'],
        message: messages.passwordSameAsData,
      })
    }
  })
