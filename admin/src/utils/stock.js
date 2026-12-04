import { stockContent } from '../content/stock.js'
import { dayKeyOf, formatDayMonth } from './clinicDate.js'

/** O texto da situação do item: "Em falta desde 12/11", "Reposto em 05/11" ou "Sem registro". */
export function describeStatus(item) {
  if (!item.lastEvent) {
    return stockContent.status.none
  }

  const day = formatDayMonth(dayKeyOf(item.lastEvent.occurredAt))

  return item.status === 'OUT' ? stockContent.status.out(day) : stockContent.status.restocked(day)
}
