import { actionContent } from '../content/agenda.js'
import { dayKeyOf, formatShortDay, formatTime } from './clinicDate.js'

// Primeiro as ações principais (confirmar, aprovar, concluir), depois as difíceis de desfazer.
const ACTION_ORDER = ['confirm', 'approve', 'complete', 'reportIncome', 'decline', 'reject', 'withdraw', 'noShow', 'cancel', 'reopen']

/** "ter., 24 de nov., às 09:00" (no fuso da clínica), para os textos dos diálogos. */
export function describeWhen({ startsAt }) {
  return `${formatShortDay(dayKeyOf(startsAt))}, às ${formatTime(startsAt)}`
}

/**
 * Textos e aparência de uma ação para o perfil da pessoa. Só "complete" depende do perfil:
 * a recepção diz "Compareceu" e a proprietária, "Marcar como realizada".
 */
export function resolveAction(action, role) {
  const content = actionContent[action]

  if (!content) {
    throw new Error(`Ação sem texto: ${action}`)
  }

  const pick = (value) => (value !== null && typeof value === 'object' && !Array.isArray(value) && role in value ? value[role] : value)

  return {
    label: pick(content.label),
    variant: content.variant,
    hard: content.hard,
    title: pick(content.title),
    text: pick(content.text),
    keepLabel: content.keepLabel,
    confirmLabel: pick(content.confirmLabel),
    busyLabel: pick(content.busyLabel),
    done: pick(content.done),
  }
}

/** As ações permitidas, na ordem de exibição; ações que o painel não conhece são descartadas. */
export function orderActions(actions) {
  return ACTION_ORDER.filter((action) => actions.includes(action))
}

/**
 * As ações que o perfil pode ver. `reportIncome` (informar o valor) é só da proprietária: para a
 * recepção é descartada, mesmo que viesse na lista. A proprietária conclui pelo diálogo de valor,
 * então o `complete` cru some do lugar dele (só chega por "Informar depois", dentro do diálogo).
 */
export function visibleActions(allowedActions, staffRole) {
  const actions = staffRole === 'OWNER' ? allowedActions : allowedActions.filter((action) => action !== 'reportIncome')

  return actions.includes('reportIncome') ? actions.filter((action) => action !== 'complete') : actions
}

/** Concluir (consulta confirmada que já terminou) ou corrigir o valor (já realizada). */
export const incomeMode = ({ status }) => (status === 'COMPLETED' ? 'correct' : 'conclude')
