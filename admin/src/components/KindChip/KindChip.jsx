import { ArrowDownLeft, ArrowUpRight, Repeat } from 'lucide-react'
import { financeContent } from '../../content/finance.js'
import './KindChip.css'

// O chip do gasto fixo (`recurring`) e o do variável: o ícone e o texto os distinguem; a borda tracejada
// só diz "é gasto".
const chipOf = (kind, recurring) => {
  if (kind === 'INCOME') {
    return { Icon: ArrowDownLeft, label: financeContent.entries.kind.INCOME }
  }

  return recurring
    ? { Icon: Repeat, label: financeContent.entries.kind.FIXED }
    : { Icon: ArrowUpRight, label: financeContent.entries.kind.VARIABLE }
}

/**
 * Chip do tipo do lançamento (docs/design-painel-administrativo.md, 19.3): Ganho (seta para dentro),
 * Gasto fixo (`recurring`, ícone de repetição, entra sozinho todo mês) ou Gasto variável (seta para fora),
 * os dois gastos com borda tracejada. O tipo é dito por ícone, texto e borda, e o valor leva "+" ou "−":
 * nada depende só de cor.
 */
export function KindChip({ kind, recurring = false }) {
  const { Icon, label } = chipOf(kind, recurring)

  return (
    <span className="kind-chip" data-kind={kind}>
      <Icon className="kind-chip__icon" aria-hidden="true" strokeWidth={1.75} />
      {label}
    </span>
  )
}
