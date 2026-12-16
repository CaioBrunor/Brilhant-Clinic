import { schedulingContent } from '../content/scheduling.js'
import { formatPrice } from './formatPrice.js'

const content = schedulingContent.faceRegions

// A segunda linha do resumo da ação nomeia até duas regiões; com mais, só diz quantas.
const MAX_NAMED_REGIONS = 2

/**
 * Resumo da escolha de regiões. `regions` é a lista ligada ao procedimento, na ordem do catálogo
 * (`[{ key, label, priceCents }]`); `selectedKeys`, as chaves tocadas. Devolve as escolhidas na
 * ordem do catálogo, a quantidade, o total das que têm preço (nulo se nenhuma tem) e quantas
 * ficaram sem preço. O total é informativo: quem fixa o preço é o servidor, ao registrar o pedido.
 */
export function summarizeRegions(regions, selectedKeys) {
  const chosen = regions.filter((region) => selectedKeys.includes(region.key))
  const priced = chosen.filter((region) => region.priceCents !== null)

  return {
    chosen,
    count: chosen.length,
    totalCents: priced.length === 0 ? null : priced.reduce((sum, region) => sum + region.priceCents, 0),
    unpricedCount: chosen.length - priced.length,
  }
}

/**
 * Escolha que sobrevive a um recarregamento dos procedimentos (o servidor recusou o pedido
 * porque as regiões ou os preços mudaram): fica o que ainda existe no procedimento. Sem regiões
 * no procedimento, não há escolha de região.
 */
export function reconcileRegionChoice(choice, regions) {
  return {
    keys: choice.keys.filter((key) => regions.some((region) => region.key === key)),
    deferred: choice.deferred && regions.length > 0,
  }
}

/** Preço da região em texto: "R$ 600,00" ou "a confirmar com a clínica". */
export function describeRegionPrice(priceCents) {
  return priceCents === null ? content.priceToConfirm : formatPrice(priceCents)
}

/** Segunda linha do resumo da ação: "Botox · Testa e Boca e lábios". */
export function describeChosenRegions(serviceName, chosen, deferred) {
  if (deferred) {
    return `${serviceName} · ${content.actionChoiceDeferred}`
  }

  if (chosen.length > MAX_NAMED_REGIONS) {
    return `${serviceName} · ${content.count(chosen.length)}`
  }

  return `${serviceName} · ${chosen.map((region) => region.label).join(' e ')}`
}

/**
 * Texto da região viva (leitor de tela) a cada mudança da escolha. `after` é o resumo depois da
 * mudança, com `deferred`. Sem repetir a lista inteira: só o que mudou e o total.
 */
export function describeAnnouncement({ type, label, after, clearedDeferred, clearedRegions }) {
  const { announce } = content

  if (type === 'deferred') {
    return [announce.deferred, clearedRegions && announce.clearedRegions].filter(Boolean).join(' ')
  }

  if (type === 'deferred-removed') {
    return announce.deferredRemoved
  }

  const lead = type === 'chosen' ? announce.chosen(label) : announce.removed(label)

  if (after.count === 0) {
    return `${lead} ${content.none}`
  }

  const total =
    after.totalCents === null ? content.priceToConfirm : announce.total(formatPrice(after.totalCents))
  const state = `${content.count(after.count)}, ${total}.`

  return [lead, clearedDeferred && announce.clearedDeferred, state].filter(Boolean).join(' ')
}
