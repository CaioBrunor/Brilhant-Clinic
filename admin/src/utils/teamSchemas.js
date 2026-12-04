import { z } from 'zod'
import { accountContent } from '../content/account.js'
import { teamContent } from '../content/team.js'
import { totpCode } from './authSchemas.js'

/* Convidar recepção: nome, e-mail e o código do app. A validação do servidor é a que vale. */
const messages = teamContent.form

export const inviteSchema = z.object({
  name: z.string().trim().min(1, { error: messages.nameRequired, abort: true }).max(100, messages.nameTooLong),
  email: z
    .string()
    .trim()
    .min(1, { error: messages.emailRequired, abort: true })
    .max(254, messages.emailInvalid)
    .pipe(z.email(messages.emailInvalid)),
  code: totpCode(accountContent.validation),
})
