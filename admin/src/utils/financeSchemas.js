import { z } from 'zod'
import { financeContent } from '../content/finance.js'
import { isRealDay } from './dayParam.js'
import { parseMoney } from './money.js'

/*
 * Lançamento manual de ganho ou gasto (docs/painel-administrativo.md, 6.1). A validação do
 * servidor é a que vale; esta dá resposta rápida. Valor: de 1 centavo a R$ 1.000.000,00 (o ganho de
 * consulta, que aceita 0, não passa por aqui: é o diálogo de valor).
 */
const messages = financeContent.validation
const MAX_CENTS = 100_000_000

export const entrySchema = z.object({
  kind: z.enum(['INCOME', 'EXPENSE']),
  amount: z
    .string()
    .trim()
    .min(1, { error: messages.amountRequired, abort: true })
    .superRefine((value, context) => {
      const cents = parseMoney(value)

      if (cents === null) {
        context.addIssue({ code: 'custom', message: messages.amountInvalid })
      } else if (cents === 0) {
        context.addIssue({ code: 'custom', message: messages.amountZero })
      } else if (cents > MAX_CENTS) {
        context.addIssue({ code: 'custom', message: messages.amountTooBig })
      }
    }),
  date: z
    .string()
    .min(1, { error: messages.dateRequired, abort: true })
    .refine(isRealDay, messages.dateRequired),
  category: z
    .string()
    .trim()
    .min(1, { error: messages.categoryRequired, abort: true })
    .max(40, messages.categoryTooLong),
  description: z.string().trim().max(140, messages.descriptionTooLong),
  marketing: z.boolean(),
})

/** Corpo de POST /finance/entries. `marketing` só existe no gasto; sem descrição, o campo não viaja. */
export function buildEntryBody(values) {
  const body = {
    kind: values.kind,
    amountCents: parseMoney(values.amount),
    occurredOn: values.date,
    category: values.category.trim(),
  }
  const description = values.description.trim()

  if (description) {
    body.description = description
  }

  if (values.kind === 'EXPENSE') {
    body.marketing = values.marketing
  }

  return body
}

/**
 * Só o que mudou, para PATCH. Apagar a descrição manda `null`. Num gasto com divulgação trocado
 * para ganho, a divulgação sai junto (ela só faz sentido no gasto). Sem mudança: objeto vazio.
 */
export function buildEntryChanges(entry, values) {
  const next = buildEntryBody(values)
  const changes = {}

  for (const field of ['kind', 'amountCents', 'occurredOn', 'category']) {
    if (next[field] !== entry[field]) {
      changes[field] = next[field]
    }
  }

  if ((next.description ?? null) !== (entry.description ?? null)) {
    changes.description = next.description ?? null
  }

  const marketing = next.marketing ?? false

  if (marketing !== entry.marketing) {
    changes.marketing = marketing
  }

  return changes
}
