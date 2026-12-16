import { errorMessages } from '../content/errors.js'
import { DEFAULT_UNIT, stockContent, UNITS } from '../content/stock.js'
import { describeConflict, describeRateLimit, hasOwnMessage, isForbidden } from './apiErrors.js'

/** A busca só aparece quando a lista de produtos em uso chega a este tamanho. */
export const SEARCH_MIN_ITEMS = 8

const unitNames = (unit) => UNITS[unit] ?? UNITS[DEFAULT_UNIT]

/** "1 frasco" e "49 frascos": o número (com ponto de milhar) e a unidade no plural certo. */
export function formatQuantity(quantity, unit) {
  const [singular, plural] = unitNames(unit)

  return `${quantity.toLocaleString('pt-BR')} ${quantity === 1 ? singular : plural}`
}

/** Minúsculas, sem acento e sem espaço a mais: "Anestésico" e "anestesico" são o mesmo nome. */
export function normalizeName(name) {
  return name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim().replace(/\s+/g, ' ')
}

const byName = (a, b) => a.name.localeCompare(b.name, 'pt-BR')
// "Conferir quantidade" primeiro, depois "Em falta", depois os demais; cada grupo por nome.
const RANK = { CHECK: 0, OUT: 1, IN_STOCK: 2 }
const byRankThenName = (a, b) => RANK[a.status] - RANK[b.status] || byName(a, b)

/** Os produtos em uso (conferir, em falta, demais; cada grupo por nome) e os removidos (por nome). */
export function splitItems(items) {
  return {
    active: items.filter((item) => item.active).sort(byRankThenName),
    removed: items.filter((item) => !item.active).sort(byName),
  }
}

/**
 * O resumo do alto: produtos em uso, em falta (só `OUT`) e, com `withMoney` (quem tem `finance.view`), o valor
 * do estoque: quantidade vezes valor unitário dos produtos que têm valor e quantidade conferida. `left` é
 * quantos ficaram fora da soma. Sem `withMoney`, os dois são null: nada de dinheiro para a recepção.
 */
export function stockSummary(active, { withMoney }) {
  const counted = active.filter((item) => item.status !== 'CHECK' && typeof item.unitPriceCents === 'number')

  return {
    products: active.length,
    out: active.filter((item) => item.status === 'OUT').length,
    valueCents: withMoney ? counted.reduce((total, item) => total + item.quantity * item.unitPriceCents, 0) : null,
    left: withMoney ? active.length - counted.length : null,
  }
}

const SHOWN_USAGES = 2

/** "Preenchimento labial (1 frasco por atendimento)", até 2 procedimentos e "…e mais N"; sem nenhum, a frase de que nada desconta sozinho. */
export function usedInText(item) {
  const text = stockContent.usedIn

  if (item.usage.length === 0) {
    return text.none
  }

  const shown = item.usage
    .slice(0, SHOWN_USAGES)
    .map((use) => text.one(use.serviceName, text.perAppointment(formatQuantity(use.perAppointment, item.unit))))
    .join(', ')
  const more = item.usage.length - SHOWN_USAGES

  return more > 0 ? `${shown} ${text.more(more)}` : shown
}

/** Os produtos cujo nome tem o trecho digitado. Busca vazia devolve a própria lista. */
export function searchItems(items, term) {
  const needle = normalizeName(term)

  return needle ? items.filter((item) => normalizeName(item.name).includes(needle)) : items
}

/** O produto de mesmo nome (sem acento e sem maiúscula), ou null. */
export function findByName(items, name) {
  const key = normalizeName(name)

  return items.find((item) => normalizeName(item.name) === key) ?? null
}

/**
 * A lista carregada com o que o servidor devolveu depois das ações: produtos trocados (`changed`,
 * por id), apagados (`gone`) e criados (os de `changed` que a lista carregada ainda não tem).
 */
export function mergeItems(loaded, { changed, gone }) {
  const known = new Set(loaded.map(({ id }) => id))

  return [
    ...loaded.filter(({ id }) => !gone.has(id)).map((item) => changed.get(item.id) ?? item),
    ...[...changed.values()].filter(({ id }) => !known.has(id)),
  ]
}

/** O texto de uma ação do estoque que falhou: limite de pedidos, falta de acesso, mensagem do servidor ou o texto genérico. */
export function describeStockFailure(error) {
  if (error.status === 429) {
    return describeRateLimit(error)
  }

  if (isForbidden(error)) {
    return stockContent.errors.forbidden
  }

  if (hasOwnMessage(error)) {
    return error.message
  }

  return describeConflict(error) ?? errorMessages.unexpected
}
