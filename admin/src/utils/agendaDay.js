import { addDays, dayKeyOf, formatShortDay } from './clinicDate.js'

/**
 * Distribui consultas e bloqueios pelos dias pedidos (dia local da clínica). Devolve um Map
 * `dia → { appointments, blocks }`, com todos os dias (mesmo os vazios). As consultas saem em ordem
 * de horário; os bloqueios de dia inteiro vêm antes dos de período. Um bloqueio de vários dias
 * entra em cada dia que cobre; ao terminar à meia-noite, não invade o dia seguinte.
 */
export function entriesByDay(dayKeys, appointments, blocks) {
  const result = new Map(dayKeys.map((day) => [day, { appointments: [], blocks: [] }]))

  for (const appointment of appointments) {
    result.get(dayKeyOf(appointment.startsAt))?.appointments.push(appointment)
  }

  for (const block of blocks) {
    const firstDay = dayKeyOf(block.startsAt)
    const lastDay = dayKeyOf(new Date(new Date(block.endsAt).getTime() - 1))

    for (let day = firstDay; day <= lastDay; day = addDays(day, 1)) {
      result.get(day)?.blocks.push(block)
    }
  }

  for (const entries of result.values()) {
    entries.appointments.sort((a, b) => a.startsAt.localeCompare(b.startsAt))
    entries.blocks.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.startsAt.localeCompare(b.startsAt))
  }

  return result
}

/**
 * A consulta precisa de uma decisão da equipe: pedido do site, registro aguardando aprovação ou
 * confirmada que já terminou e ainda não tem resultado. Marca a linha com o filete âmbar.
 */
export function needsAction({ status, endsAt }, now = new Date()) {
  if (status === 'REQUESTED' || status === 'PENDING_APPROVAL') {
    return true
  }

  return status === 'CONFIRMED' && new Date(endsAt) <= now
}

/**
 * Consultas e bloqueios de um dia numa lista só, na ordem em que aparecem: bloqueios de dia inteiro
 * primeiro, depois o resto por horário de início (num empate, o bloqueio vem antes da consulta).
 * Cada item é `{ type: 'block', key, block }` ou `{ type: 'appointment', key, appointment }`.
 */
export function mergeEntries({ appointments, blocks }) {
  const items = [
    ...blocks.map((block) => ({ type: 'block', key: `block-${block.id}`, block })),
    ...appointments.map((appointment) => ({ type: 'appointment', key: `appointment-${appointment.id}`, appointment })),
  ]
  const startOf = (item) => (item.type === 'block' ? item.block.startsAt : item.appointment.startsAt)
  const allDay = (item) => item.type === 'block' && item.block.allDay

  return items.sort(
    (a, b) =>
      Number(allDay(b)) - Number(allDay(a)) ||
      startOf(a).localeCompare(startOf(b)) ||
      Number(b.type === 'block') - Number(a.type === 'block'),
  )
}

/**
 * Quando é o bloqueio, em texto curto: "ter., 24 de nov." (um dia) ou
 * "ter., 24 de nov. a qui., 26 de nov." (vários dias). Para a lista de Bloqueios.
 */
export function describeBlockDays(block) {
  const first = dayKeyOf(block.startsAt)
  const last = dayKeyOf(new Date(new Date(block.endsAt).getTime() - 1))

  return first === last ? formatShortDay(first) : `${formatShortDay(first)} a ${formatShortDay(last)}`
}
