import { z } from 'zod'
import { accountContent } from '../content/account.js'
import { loginContent, setupContent } from '../content/auth.js'

/*
 * Validação de usabilidade dos formulários. A do servidor é a que vale; estas regras a
 * espelham para dar resposta rápida (senha como no cadastro de paciente: 10 caracteres a
 * 72 bytes, sem NUL, diferente do nome e do e-mail).
 */
const PASSWORD_MIN_CHARS = 10
const PASSWORD_MAX_BYTES = 72

const passwordByteLength = (password) => new TextEncoder().encode(password).length

const withoutSpaces = (value) => value.replace(/\s/g, '')

// O campo mostra o código do app como "123 456" (ou colado com hífen); o servidor recebe só os dígitos.
const withoutSeparators = (value) => value.replace(/[\s-]/g, '')

/** "abcde fghjk" ou "abcdefghjk" viram "ABCDE-FGHJK", o formato da lista de códigos. */
export function normalizeRecoveryCode(value) {
  const compact = withoutSpaces(value).replace(/-/g, '').toUpperCase()

  return compact.length === 10 ? `${compact.slice(0, 5)}-${compact.slice(5)}` : compact
}

function passwordRules(messages) {
  return z
    .string()
    .min(1, messages.passwordRequired)
    .refine((value) => Array.from(value).length >= PASSWORD_MIN_CHARS, messages.passwordTooShort)
    .refine((value) => passwordByteLength(value) <= PASSWORD_MAX_BYTES, messages.passwordTooLong)
    .refine((value) => !value.includes('\u0000'), messages.passwordForbiddenChar)
}

export function totpCode(messages) {
  return z
    .string()
    .transform(withoutSeparators)
    .pipe(z.string().min(1, messages.codeRequired).regex(/^\d{6}$/, messages.codeInvalid))
}

const loginMessages = loginContent.validation

/** Entrar: o código é o do app (6 dígitos) ou, alternando, um código de recuperação. */
export function createLoginSchema(useRecoveryCode) {
  const code = useRecoveryCode
    ? z
        .string()
        .transform(normalizeRecoveryCode)
        .pipe(
          z
            .string()
            .min(1, loginMessages.codeRequired)
            .regex(/^[A-Z0-9]{5}-[A-Z0-9]{5}$/, loginMessages.recoveryInvalid),
        )
    : totpCode(loginMessages)

  return z.object({
    email: z
      .string()
      .trim()
      .min(1, loginMessages.emailRequired)
      .max(254, loginMessages.emailInvalid)
      .pipe(z.email(loginMessages.emailInvalid)),
    password: z.string().min(1, loginMessages.passwordRequired),
    code,
  })
}

/** Primeiro acesso, passo 2: senha nova, confirmada e diferente do nome e do e-mail. */
export function createSetupPasswordSchema({ name, email }) {
  const messages = setupContent.validation

  return z
    .object({
      password: passwordRules(messages),
      confirm: z.string().min(1, messages.confirmRequired),
    })
    .superRefine((data, context) => {
      const password = data.password.trim().toLowerCase()

      if (password === email.trim().toLowerCase() || password === name.trim().toLowerCase()) {
        context.addIssue({ code: 'custom', path: ['password'], message: messages.passwordSameAsData })
      }

      if (data.confirm && data.password !== data.confirm) {
        context.addIssue({ code: 'custom', path: ['confirm'], message: messages.confirmMismatch })
      }
    })
}

/** Primeiro acesso, passo 3: o código do app que prova que o autenticador foi configurado. */
export const setupCodeSchema = z.object({ code: totpCode(setupContent.validation) })

const accountMessages = accountContent.validation

/** Minha conta: gerar códigos e encerrar sessões só pedem o código do app. */
export const codeOnlySchema = z.object({ code: totpCode(accountMessages) })

export const accountPasswordSchema = z.object({
  currentPassword: z.string().min(1, accountMessages.currentRequired),
  newPassword: passwordRules(accountMessages),
  code: totpCode(accountMessages),
})
