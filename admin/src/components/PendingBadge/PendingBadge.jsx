import { agendaContent } from '../../content/agenda.js'
import { usePendingCount } from '../../contexts/usePendingCount.js'
import { badgeText } from '../../utils/pendingCount.js'
import './PendingBadge.css'

/**
 * Pílula de pendências (docs/design-painel-administrativo.md, 5.5): o número no item "Pedidos" da
 * navegação ("99+" acima de 99; zero não mostra nada). O número visível é só decoração
 * (`aria-hidden`); o leitor de tela ouve "3 pendências". O anúncio de quando o número aumenta é
 * feito à parte, numa região `aria-live` do layout. Com `silent`, nem o texto oculto é lido (o trilho e
 * o dock aparecem juntos a partir de 1051 px: só o do trilho fala).
 */
export function PendingBadge({ silent = false }) {
  const { count } = usePendingCount()
  const text = badgeText(count)

  if (!text) {
    return null
  }

  // `silent`: o mesmo contador já é lido em outro lugar da tela (o trilho e o dock aparecem juntos).
  return (
    <span className="pending-badge">
      <span aria-hidden="true">{text}</span>
      {!silent && <span className="visually-hidden">{agendaContent.pending.hidden(count)}</span>}
    </span>
  )
}
