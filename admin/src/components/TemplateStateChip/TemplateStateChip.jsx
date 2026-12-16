import { CircleCheck, CircleX, EyeOff, Hourglass } from 'lucide-react'
import { anamnesisContent } from '../../content/anamnesis.js'
import './TemplateStateChip.css'

const ICONS = { provisional: Hourglass, active: CircleCheck, hidden: EyeOff, inactive: CircleX }

/**
 * Chip do estado de um modelo de anamnese (docs/design-painel-administrativo.md, 19.5): Provisório
 * (borda tracejada na cor de pendente), Em uso, Oculto e Desativado (tracejados). O estado é dito por
 * ícone, texto e borda, nunca só por cor. O "Provisório" existe só no painel: nunca sai no papel.
 */
export function TemplateStateChip({ state }) {
  const Icon = ICONS[state]

  return (
    <span className="template-state-chip" data-state={state}>
      <Icon className="template-state-chip__icon" aria-hidden="true" strokeWidth={1.75} />
      {anamnesisContent.list.states[state]}
    </span>
  )
}
