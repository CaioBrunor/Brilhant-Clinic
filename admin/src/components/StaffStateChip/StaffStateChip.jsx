import { CircleCheck, CircleX, Hourglass } from 'lucide-react'
import { teamContent } from '../../content/team.js'
import './StaffStateChip.css'

const ICONS = { ACTIVE: CircleCheck, PENDING_SETUP: Hourglass, DISABLED: CircleX }

/**
 * Chip do estado da conta (docs/design-painel-administrativo.md, 7.11): Ativa, Aguardando primeiro
 * acesso (borda tracejada) ou Desativada. O estado é dito por ícone, texto e borda, nunca só por cor.
 */
export function StaffStateChip({ state }) {
  const Icon = ICONS[state]

  return (
    <span className="staff-state-chip" data-state={state}>
      <Icon className="staff-state-chip__icon" aria-hidden="true" strokeWidth={1.75} />
      {teamContent.states[state]}
    </span>
  )
}
