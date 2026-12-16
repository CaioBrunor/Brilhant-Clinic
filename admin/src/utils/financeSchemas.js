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

const MONTH_INPUT = /^(0[1-9]|1[0-2])\/(\d{4})$/
const MIN_YEAR = 2000
const MAX_YEAR = 2100

/** "03/2027" (o que se digita) vira "2027-03" (o que a API usa); texto que não é um mês, null. */
export function monthFromInput(text) {
  const match = MONTH_INPUT.exec(typeof text === 'string' ? text.trim() : '')

  if (!match || Number(match[2]) < MIN_YEAR || Number(match[2]) > MAX_YEAR) {
    return null
  }

  return `${match[2]}-${match[1]}`
}

/** "2027-03" vira "03/2027". */
export const monthToInput = (monthKey) => `${monthKey.slice(5, 7)}/${monthKey.slice(0, 4)}`

// Valor de um lançamento ou de um gasto fixo: claro, maior que zero e até R$ 1.000.000,00.
const amountField = z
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
  })

const categoryField = z
  .string()
  .trim()
  .min(1, { error: messages.categoryRequired, abort: true })
  .max(40, messages.categoryTooLong)

export const entrySchema = z.object({
  kind: z.enum(['INCOME', 'EXPENSE']),
  amount: amountField,
  date: z
    .string()
    .min(1, { error: messages.dateRequired, abort: true })
    .refine(isRealDay, messages.dateRequired),
  category: categoryField,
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

/**
 * Gasto fixo (docs/painel-administrativo.md, 17.3): categoria, descrição, valor por mês, dia do mês (1 a
 * 31), mês de início e, se houver, mês de fim (não antes do início). Os meses se digitam como "03/2027".
 * Quem confere o intervalo do mês de início (12 meses atrás a 12 à frente) é a API.
 */
export const fixedExpenseSchema = z
  .object({
    category: categoryField,
    description: z.string().trim().max(140, messages.descriptionTooLong),
    amount: amountField,
    day: z
      .string()
      .trim()
      .refine((value) => /^\d{1,2}$/.test(value) && Number(value) >= 1 && Number(value) <= 31, messages.dayInvalid),
    start: z.string().trim().refine((value) => monthFromInput(value) !== null, messages.monthInvalid),
    end: z
      .string()
      .trim()
      .refine((value) => value === '' || monthFromInput(value) !== null, messages.monthInvalid),
    marketing: z.boolean(),
  })
  .superRefine((values, context) => {
    const start = monthFromInput(values.start)
    const end = monthFromInput(values.end)

    if (start && end && end < start) {
      context.addIssue({ code: 'custom', path: ['end'], message: messages.endBeforeStart })
    }
  })

/** Corpo de POST /finance/fixed-expenses. Sem descrição e sem mês de fim, os campos não viajam. */
export function buildFixedExpenseBody(values) {
  const body = {
    category: values.category.trim(),
    amountCents: parseMoney(values.amount),
    dayOfMonth: Number(values.day),
    startMonth: monthFromInput(values.start),
    marketing: values.marketing,
  }
  const description = values.description.trim()
  const end = monthFromInput(values.end)

  if (description) {
    body.description = description
  }

  if (end) {
    body.endMonth = end
  }

  return body
}

/**
 * Só o que mudou, para PATCH (o mês de início não se edita). Apagar a descrição ou o mês de fim manda
 * `null`. Sem mudança: objeto vazio.
 */
export function buildFixedExpenseChanges(fixed, values) {
  const next = buildFixedExpenseBody(values)
  const changes = {}

  for (const field of ['category', 'amountCents', 'dayOfMonth', 'marketing']) {
    if (next[field] !== fixed[field]) {
      changes[field] = next[field]
    }
  }

  if ((next.description ?? null) !== (fixed.description ?? null)) {
    changes.description = next.description ?? null
  }

  if ((next.endMonth ?? null) !== (fixed.endMonth ?? null)) {
    changes.endMonth = next.endMonth ?? null
  }

  return changes
}
