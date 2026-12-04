import { z } from 'zod'
import { settingsContent } from '../content/settings.js'
import { parseMoney } from './money.js'

/*
 * Formulário "Editar procedimento" (docs/design-painel-administrativo.md, 7.12). Duração em minutos,
 * de 15 em 15; preço em reais (vazio = "a confirmar com a clínica", que vai como nulo); ativo. A
 * validação do servidor é a que vale.
 */
const messages = settingsContent.form.validation
const STEP = 15
const MAX_DURATION = 480
const MAX_PRICE_CENTS = 100_000_000

export const serviceSchema = z.object({
  duration: z
    .string()
    .trim()
    .min(1, { error: messages.durationRequired, abort: true })
    .superRefine((value, context) => {
      if (!/^\d+$/.test(value) || Number(value) < STEP) {
        context.addIssue({ code: 'custom', message: messages.durationInvalid })
      } else if (Number(value) > MAX_DURATION) {
        context.addIssue({ code: 'custom', message: messages.durationMax })
      } else if (Number(value) % STEP !== 0) {
        context.addIssue({ code: 'custom', message: messages.durationStep })
      }
    }),
  price: z
    .string()
    .trim()
    .superRefine((value, context) => {
      if (value === '') {
        return
      }

      const cents = parseMoney(value)

      if (cents === null) {
        context.addIssue({ code: 'custom', message: messages.priceInvalid })
      } else if (cents === 0) {
        // R$ 0,00 apareceria no site como preço de verdade: "ainda não informado" é o campo vazio.
        context.addIssue({ code: 'custom', message: messages.priceZero })
      } else if (cents > MAX_PRICE_CENTS) {
        context.addIssue({ code: 'custom', message: messages.priceMax })
      }
    }),
  active: z.boolean(),
})

/** Só o que mudou, para o PATCH: duração em número, preço em centavos (vazio = nulo). */
export function buildServiceChanges(values, service) {
  const changes = {}
  const duration = Number(values.duration)
  const priceText = values.price.trim()
  const priceCents = priceText === '' ? null : parseMoney(priceText)

  if (duration !== service.durationMinutes) {
    changes.durationMinutes = duration
  }

  if (priceCents !== service.priceCents) {
    changes.priceCents = priceCents
  }

  if (values.active !== service.active) {
    changes.active = values.active
  }

  return changes
}
