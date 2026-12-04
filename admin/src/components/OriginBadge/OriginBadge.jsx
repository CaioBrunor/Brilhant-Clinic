import { ClipboardPen } from 'lucide-react'
import { originContent } from '../../content/agenda.js'
import './OriginBadge.css'

/**
 * Selo "Por fora" (docs/design-painel-administrativo.md, 6.6): a origem da consulta registrada
 * pela equipe. Retângulo, não pílula, para não ser confundido com o chip de estado. Os pedidos do
 * site não levam selo.
 */
export function OriginBadge() {
  return (
    <span className="origin-badge">
      <ClipboardPen className="origin-badge__icon" aria-hidden="true" strokeWidth={1.75} />
      {originContent.badge}
    </span>
  )
}
