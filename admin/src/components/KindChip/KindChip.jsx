import { ArrowDownLeft, ArrowUpRight } from 'lucide-react'
import { financeContent } from '../../content/finance.js'
import './KindChip.css'

/**
 * Chip do tipo do lançamento: Ganho (seta para dentro) ou Gasto (seta para fora, borda
 * tracejada). O tipo é dito por ícone, texto e borda, e o valor leva "+" ou "−": nada depende só
 * de cor.
 */
export function KindChip({ kind }) {
  const Icon = kind === 'INCOME' ? ArrowDownLeft : ArrowUpRight

  return (
    <span className="kind-chip" data-kind={kind}>
      <Icon className="kind-chip__icon" aria-hidden="true" strokeWidth={1.75} />
      {financeContent.entries.kind[kind]}
    </span>
  )
}
