import { z } from 'zod'
import { stockContent } from '../content/stock.js'

/* Nome do item de estoque: 1 a 80 caracteres. A validação do servidor é a que vale. */
const messages = stockContent.form

export const stockItemSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, { error: messages.nameRequired, abort: true })
    .max(80, messages.nameTooLong),
  active: z.boolean(),
})

/** Só o que mudou, para o PATCH (nome já sem espaços nas pontas). */
export function buildItemChanges(values, item) {
  const changes = {}

  if (values.name !== item.name) {
    changes.name = values.name
  }

  if (values.active !== item.active) {
    changes.active = values.active
  }

  return changes
}
