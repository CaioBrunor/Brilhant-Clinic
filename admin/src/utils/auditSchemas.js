import { z } from 'zod'
import { auditContent } from '../content/audit.js'
import { isRealDay } from './dayParam.js'

/* Período da Auditoria: duas datas reais, a primeira não depois da segunda, até 366 dias (os dois dias
 * contados, como a API). O servidor confere de novo. */
const messages = auditContent.filter
const MAX_DAYS = 366
const daysBetween = (from, to) => Math.round((new Date(`${to}T12:00:00Z`) - new Date(`${from}T12:00:00Z`)) / 86_400_000)

export const auditPeriodSchema = z
  .object({
    from: z.string().min(1, { error: messages.fromRequired, abort: true }).refine(isRealDay, messages.fromRequired),
    to: z.string().min(1, { error: messages.toRequired, abort: true }).refine(isRealDay, messages.toRequired),
  })
  .superRefine((period, context) => {
    if (!isRealDay(period.from) || !isRealDay(period.to)) {
      return
    }

    if (period.from > period.to) {
      context.addIssue({ code: 'custom', path: ['from'], message: messages.order })
    } else if (daysBetween(period.from, period.to) + 1 > MAX_DAYS) {
      context.addIssue({ code: 'custom', path: ['to'], message: messages.tooLong })
    }
  })
