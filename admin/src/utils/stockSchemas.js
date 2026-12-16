import { z } from 'zod'
import { UNITS, stockContent } from '../content/stock.js'
import { parseMoney } from './money.js'

/*
 * Esquemas e corpos do Estoque com quantidade (docs/design-painel-administrativo.md, 7.9.2). A validação do
 * servidor é a que vale; esta dá resposta rápida. O valor (`price`) só existe para quem tem `finance.view`
 * (`withMoney`): para a recepção ele nem entra no esquema, e o corpo nunca o leva.
 */
const messages = stockContent.form
const usageMessages = stockContent.usageFields
const restockMessages = stockContent.restockForm
const correctMessages = stockContent.correctForm
const MAX_QUANTITY = 99_999
const MAX_PER_APPOINTMENT = 999
const MAX_PRICE_CENTS = 100_000_000
const REASONS = ['COUNT', 'LOSS', 'DISCARD', 'OTHER']

const name = z.string().trim().min(1, { error: messages.nameRequired, abort: true }).max(80, messages.nameTooLong)
const unit = z.enum(Object.keys(UNITS))

// Valor opcional: vazio não manda nada; senão, um valor claro, maior que zero e até R$ 1.000.000,00.
const price = z.string().superRefine((value, context) => {
  if (value.trim() === '') {
    return
  }

  const cents = parseMoney(value)

  if (cents === null) {
    context.addIssue({ code: 'custom', message: messages.priceInvalid })
  } else if (cents === 0) {
    context.addIssue({ code: 'custom', message: messages.priceZero })
  } else if (cents > MAX_PRICE_CENTS) {
    context.addIssue({ code: 'custom', message: messages.priceTooBig })
  }
})

const quantityText = (required, tooBig) =>
  z
    .string()
    .trim()
    .min(1, { error: required, abort: true })
    .refine((value) => /^\d+$/.test(value), required)
    .refine((value) => Number(value) <= MAX_QUANTITY, tooBig)

/** Adicionar (com a quantidade que tem agora) ou editar (sem quantidade: ela só muda por Repor e Corrigir). */
export function productSchema({ adding, withMoney }) {
  return z.object({
    name,
    unit,
    ...(adding && { quantity: quantityText(messages.quantityRequired, messages.quantityTooBig) }),
    ...(withMoney && { price }),
  })
}

/** Repor: a quantidade que chegou (1 em diante, o total até 99.999) e, com dinheiro, o novo valor. */
export function restockSchema({ current, withMoney }) {
  return z.object({
    quantity: z
      .string()
      .trim()
      .min(1, { error: restockMessages.required, abort: true })
      .refine((value) => /^\d+$/.test(value) && Number(value) >= 1, { error: restockMessages.atLeastOne, abort: true })
      .refine((value) => current + Number(value) <= MAX_QUANTITY, restockMessages.tooBig),
    ...(withMoney && { price }),
  })
}

/**
 * Corrigir (quantidade certa agora e o motivo, que não pode ser igual à atual) ou, com `inform`, informar a
 * quantidade de um produto que veio do estoque antigo: 0 vale, não há motivo (a tela manda `COUNT`).
 */
export function correctSchema({ current, inform }) {
  return z
    .object({
      quantity: quantityText(correctMessages.required, messages.quantityTooBig),
      ...(!inform && { reason: z.string().refine((value) => REASONS.includes(value), correctMessages.reasonRequired) }),
    })
    .superRefine((values, context) => {
      if (!inform && values.quantity !== undefined && Number(values.quantity) === current) {
        context.addIssue({ code: 'custom', path: ['quantity'], message: correctMessages.same })
      }
    })
}

/** Os usos ligados: de 1 a 999 por atendimento. Devolve `{ idDoProcedimento: mensagem }` só das linhas com erro. */
export function validateUsage(rows) {
  const errors = {}

  for (const [serviceId, row] of Object.entries(rows)) {
    if (!row.on) {
      continue
    }

    if (row.per.trim() === '') {
      errors[serviceId] = usageMessages.perAppointmentRequired
    } else if (!/^\d+$/.test(row.per) || Number(row.per) < 1 || Number(row.per) > MAX_PER_APPOINTMENT) {
      errors[serviceId] = usageMessages.perAppointmentRange
    }
  }

  return errors
}

const usageBody = (rows) =>
  Object.entries(rows)
    .filter(([, row]) => row.on)
    .map(([serviceId, row]) => ({ serviceId, perAppointment: Number(row.per) }))

/** Corpo de POST /stock/items. Sem valor, a chave não vai (e a recepção nunca a manda). */
export function buildCreateBody(values, usage, { withMoney }) {
  const body = {
    name: values.name.trim(),
    unit: values.unit,
    quantity: Number(values.quantity),
    usage: usageBody(usage),
  }
  const cents = withMoney ? parseMoney(values.price ?? '') : null

  if (cents !== null) {
    body.unitPriceCents = cents
  }

  return body
}

const sameUsage = (current, next) =>
  current.length === next.length &&
  next.every((use) => current.some((old) => old.serviceId === use.serviceId && old.perAppointment === use.perAppointment))

/**
 * Só o que mudou, para o PATCH: nome, unidade, valor (null limpa; só com dinheiro) e os usos. `usage` são as
 * linhas da tela, que só listam procedimentos ATIVOS: os usos de procedimento inativo que o produto já tem não
 * aparecem na tela e NÃO entram na comparação, então editar só o nome (ou o que não é uso) nunca manda `usage`
 * e não apaga esses usos. Mudando os usos, vai o conjunto dos procedimentos ativos (a API recusa inativo no
 * corpo). `usage` null = a lista de procedimentos não carregou: os usos não são tocados.
 */
export function buildItemChanges(values, usage, item, { withMoney }) {
  const changes = {}
  const nextName = values.name.trim()

  if (nextName !== item.name) {
    changes.name = nextName
  }

  if (values.unit !== item.unit) {
    changes.unit = values.unit
  }

  if (withMoney) {
    const cents = parseMoney(values.price ?? '')

    if (cents !== (item.unitPriceCents ?? null)) {
      changes.unitPriceCents = cents
    }
  }

  if (usage !== null) {
    const shown = new Set(Object.keys(usage))
    const nextUsage = usageBody(usage)

    if (!sameUsage(item.usage.filter((use) => shown.has(use.serviceId)), nextUsage)) {
      changes.usage = nextUsage
    }
  }

  return changes
}
