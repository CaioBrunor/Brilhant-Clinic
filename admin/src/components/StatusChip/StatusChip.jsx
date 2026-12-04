import { CheckCheck, CircleCheck, CircleHelp, CircleSlash, CircleX, Clock, Hourglass, UserX } from 'lucide-react'
import { statusContent } from '../../content/agenda.js'
import './StatusChip.css'

const ICONS = {
  REQUESTED: Clock,
  PENDING_APPROVAL: Hourglass,
  CONFIRMED: CircleCheck,
  COMPLETED: CheckCheck,
  NO_SHOW: UserX,
  CANCELLED: CircleX,
  DECLINED: CircleSlash,
  AWAITING_OUTCOME: CircleHelp,
}

/**
 * Chip do estado da consulta (docs/design-painel-administrativo.md, 6.5). O estado é dito por
 * ícone, texto e borda; a cor só vai na borda, e o texto é sempre o do `--text`.
 * `awaitingOutcome`: consulta confirmada que já terminou e ainda não tem resultado ("Sem
 * resultado"; não é um estado da API, quem calcula é a tela).
 */
export function StatusChip({ status, awaitingOutcome = false }) {
  const key = awaitingOutcome ? 'AWAITING_OUTCOME' : status
  const Icon = ICONS[key] ?? Clock

  return (
    <span className="status-chip" data-status={key}>
      <Icon className="status-chip__icon" aria-hidden="true" strokeWidth={1.75} />
      <span>{statusContent[key] ?? key}</span>
    </span>
  )
}
