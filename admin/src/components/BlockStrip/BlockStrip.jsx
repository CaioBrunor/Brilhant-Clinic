import { Ban } from 'lucide-react'
import { agendaContent } from '../../content/agenda.js'
import { formatTime } from '../../utils/clinicDate.js'
import './BlockStrip.css'

/**
 * Faixa de bloqueio (docs/design-painel-administrativo.md, 6.7): listras em cinza, ícone e texto
 * ("Dia inteiro bloqueado" ou "Bloqueado das 12:00 às 14:00") e o motivo, que é uso interno. Não é
 * interativa; apagar é em Bloqueios. `as` troca o elemento (`li`, `div`); `lead` é uma linha acima
 * (a data, na lista de Bloqueios); `children` vem depois (os botões).
 */
export function BlockStrip({ block, as: Tag = 'div', lead, children }) {
  const label = block.allDay
    ? agendaContent.block.allDay
    : agendaContent.block.range(formatTime(block.startsAt), formatTime(block.endsAt))

  return (
    <Tag className="block-strip">
      <Ban className="block-strip__icon" aria-hidden="true" strokeWidth={1.75} />
      <div className="block-strip__text">
        {lead && <p className="block-strip__lead">{lead}</p>}
        <p className="block-strip__label">{label}</p>
        {block.reason && <p className="block-strip__reason">{block.reason}</p>}
        {children}
      </div>
    </Tag>
  )
}
