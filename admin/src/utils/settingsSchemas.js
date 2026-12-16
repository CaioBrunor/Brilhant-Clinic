import { z } from 'zod'
import { faceRegionCatalog, settingsContent } from '../content/settings.js'
import { formatMoneyInput, parseMoney } from './money.js'

/*
 * Formulário "Editar procedimento" (docs/design-painel-administrativo.md, 7.12). Duração em minutos,
 * de 15 em 15; preço em reais (vazio = "a confirmar com a clínica", que vai como nulo); ativo. A
 * validação do servidor é a que vale.
 */
const messages = settingsContent.form.validation
const STEP = 15
const MAX_DURATION = 480
const MAX_PRICE_CENTS = 100_000_000

const regionSchema = z.object({ enabled: z.boolean(), price: z.string() })

// Preço em reais digitado (vazio = "a confirmar com a clínica"): devolve a mensagem de erro ou null.
function priceProblem(text, invalid) {
  const value = text.trim()

  if (value === '') {
    return null
  }

  const cents = parseMoney(value)

  if (cents === null) {
    return invalid
  }

  // R$ 0,00 apareceria no site como preço de verdade: "ainda não informado" é o campo vazio.
  if (cents === 0) {
    return messages.priceZero
  }

  return cents > MAX_PRICE_CENTS ? messages.priceMax : null
}

export const serviceSchema = z
  .object({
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
    price: z.string().trim(),
    active: z.boolean(),
    // "Cobrar por região do rosto": com ele ligado o preço único não vale e as regiões ligadas, sim.
    perRegion: z.boolean().default(false),
    regions: z.record(z.string(), regionSchema).default({}),
  })
  .superRefine((data, context) => {
    if (!data.perRegion) {
      const problem = priceProblem(data.price, messages.priceInvalid)

      if (problem) {
        context.addIssue({ code: 'custom', path: ['price'], message: problem })
      }

      return
    }

    const enabled = Object.entries(data.regions).filter(([, region]) => region.enabled)

    if (enabled.length === 0) {
      context.addIssue({ code: 'custom', path: ['perRegion'], message: settingsContent.form.regions.masterError })
    }

    for (const [key, region] of enabled) {
      const problem = priceProblem(region.price, messages.regionPriceInvalid)

      if (problem) {
        context.addIssue({ code: 'custom', path: ['regions', key, 'price'], message: problem })
      }
    }
  })

/** As regiões ligadas de um procedimento, na ordem do catálogo: `[{ key, priceCents }]`. */
export const enabledRegions = (service) =>
  (service.faceRegions ?? []).filter((region) => region.enabled).map(({ key, priceCents }) => ({ key, priceCents }))

/** Os valores iniciais do formulário a partir do procedimento (o preço das regiões desligadas também fica). */
export function regionDefaults(service) {
  return Object.fromEntries(
    faceRegionCatalog.map(({ key }) => {
      const region = (service.faceRegions ?? []).find((item) => item.key === key)

      return [key, { enabled: region?.enabled === true, price: region?.priceCents ? formatMoneyInput(region.priceCents) : '' }]
    }),
  )
}

/**
 * Só o que mudou, para o PATCH: duração em número, preço em centavos (vazio = nulo), ativo. Com "por
 * região", `faceRegions` é o conjunto INTEIRO ligado (chave e preço, nulo = a confirmar) e vai junto com
 * `priceCents: null`: o servidor recusa um procedimento com preço único e regiões ao mesmo tempo.
 * Desligar o interruptor manda `faceRegions: []` e o preço digitado.
 */
export function buildServiceChanges(values, service) {
  const changes = {}
  const duration = Number(values.duration)
  const before = enabledRegions(service)

  if (duration !== service.durationMinutes) {
    changes.durationMinutes = duration
  }

  if (values.perRegion) {
    const regions = faceRegionCatalog
      .filter(({ key }) => values.regions[key]?.enabled)
      .map(({ key }) => {
        const text = values.regions[key].price.trim()

        return { key, priceCents: text === '' ? null : parseMoney(text) }
      })

    if (JSON.stringify(regions) !== JSON.stringify(before)) {
      changes.faceRegions = regions
    }

    if (service.priceCents !== null || (changes.faceRegions && before.length === 0)) {
      changes.priceCents = null
    }
  } else {
    const priceText = values.price.trim()
    const priceCents = priceText === '' ? null : parseMoney(priceText)

    if (before.length > 0) {
      changes.faceRegions = []
    }

    if (priceCents !== service.priceCents) {
      changes.priceCents = priceCents
    }
  }

  if (values.active !== service.active) {
    changes.active = values.active
  }

  return changes
}
