import { schedulingContent } from '../content/scheduling.js'

const { missing, missingPrefix } = schedulingContent.submit

const listFormat = new Intl.ListFormat('pt-BR', { style: 'long', type: 'conjunction' })

/**
 * Frase do que ainda falta escolher, só com o que falta e na ordem do fluxo
 * ("Falta escolher: dia e horário."). `regionMissing` vale quando o procedimento tem regiões e
 * nenhuma decisão foi tomada. Sem pendência, devolve null.
 */
export function describeMissingChoices({ date, service, slot, regionMissing = false }) {
  const pending = [
    !date && missing.date,
    !service && missing.service,
    regionMissing && missing.region,
    !slot && missing.time,
  ].filter(Boolean)

  return pending.length === 0 ? null : `${missingPrefix} ${listFormat.format(pending)}.`
}

/**
 * Estado dos três passos do agendamento: feito (tem escolha), atual (o primeiro sem escolha)
 * ou por fazer. Cada passo conta pela própria escolha.
 */
export function stepStates({ date, service, slot }) {
  const done = [date, service, slot]
  const current = done.findIndex((isDone) => !isDone)

  return done.map((isDone, index) => (isDone ? 'done' : index === current ? 'current' : 'todo'))
}
