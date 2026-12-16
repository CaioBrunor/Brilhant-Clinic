import { statusContent } from '../content/agenda.js'
import { auditContent } from '../content/audit.js'
import { UNITS } from '../content/stock.js'
import { permissionsContent } from '../content/permissions.js'

/*
 * Traduz um evento da auditoria para a equipe (docs/design-painel-administrativo.md, 7.13): a ação em
 * texto, quem fez e o detalhe em palavras. Cada ação lê SÓ as chaves de detalhe que conhece (lista
 * fechada do servidor); qualquer outra chave, e qualquer código de ação novo, não aparece: a tela
 * nunca mostra um código interno nem um dado que ninguém pensou em mostrar.
 */
const text = auditContent.details
const known = (table, key) => (typeof key === 'string' && Object.hasOwn(table, key) ? table[key] : null)
const isCount = (value) => Number.isInteger(value) && value >= 0

const state = (value) => known(statusContent, value)

function transition({ from, to }) {
  return state(from) && state(to) ? `${state(from)} → ${state(to)}` : null
}

const blockKind = ({ allDay }) => (typeof allDay === 'boolean' ? (allDay ? text.allDay : text.period) : null)
const entryKind = ({ kind }) => known(text.entryKind, kind)

const fieldNames = (fields, table) =>
  Array.isArray(fields) ? fields.map((field) => known(table, field)).filter(Boolean) : []

const changed = (names) => [names.length > 0 && text.changed(names)]

// Só as permissões que o painel conhece aparecem, em palavras curtas; qualquer outra chave some.
const permissionNames = (keys) =>
  Array.isArray(keys) ? keys.map((key) => known(permissionsContent.auditLabels, key)).filter(Boolean) : []

function permissionChanges({ granted, revoked }) {
  const on = permissionNames(granted)
  const off = permissionNames(revoked)

  return [on.length > 0 && text.permissionsGranted(on), off.length > 0 && text.permissionsRevoked(off)]
}

// O desconto do estoque que a conclusão fez: quantos produtos e se faltou algum (sem nenhum valor).
const stockDiscount = ({ stockItems, stockShortfall }) => [
  isCount(stockItems) && stockItems > 0 && text.stockDiscounted(stockItems),
  stockShortfall === true && text.stockShortfall,
]

const yesNo = (table, value) => (typeof value === 'boolean' ? table[value] : null)

const DETAILS = {
  'staff.login': ({ recoveryCode }) => [recoveryCode === true && text.recoveryCode],
  'staff.login_refused': ({ count }) => [isCount(count) && text.refused(count)],
  'staff.lockout': ({ reason }) => [known(text.lockout, reason)],
  'staff.recovery_code_used': ({ remaining }) => [isCount(remaining) && text.remaining(remaining)],
  'staff.sessions_revoked': ({ count }) => [isCount(count) && text.sessions(count)],
  'staff.owner_created': ({ via }) => [known(text.via, via)],
  'staff.access_reset': ({ via }) => [known(text.via, via)],
  'appointment.reopened': (details) => [
    transition(details),
    details.incomeRemoved === true && text.incomeRemoved,
    isCount(details.stockReturned) && details.stockReturned > 0 && text.stockReturned(details.stockReturned),
  ],
  'appointment.offsite_created': ({ to, outsideHours }) => [state(to), outsideHours === true && text.outsideHours],
  'block.created': (details) => [blockKind(details), isCount(details.conflicts) && details.conflicts > 0 && text.conflicts(details.conflicts)],
  'block.deleted': (details) => [blockKind(details), known(text.blockCreatedBy, details.blockCreatedByRole)],
  'finance.entry_created': (details) => [entryKind(details), details.marketing === true && text.marketing],
  'finance.entry_updated': ({ fields }) => changed(fieldNames(fields, text.fields)),
  'staff.permissions_changed': permissionChanges,
  'finance.fixed_expense_created': ({ marketing, generatedMonths }) => [
    marketing === true && text.marketing,
    isCount(generatedMonths) && text.generatedMonths(generatedMonths),
  ],
  'finance.fixed_expense_updated': ({ fields }) => changed(fieldNames(fields, text.fixedExpenseFields)),
  'finance.fixed_expense_ended': ({ removedCurrentMonth }) => [removedCurrentMonth === true && text.removedCurrentMonth],
  'finance.fixed_expense_deleted': ({ removedEntries }) => [isCount(removedEntries) && text.removedEntries(removedEntries)],
  'anamnesis.template_created': ({ questions }) => [isCount(questions) && text.questions(questions)],
  'anamnesis.template_updated': ({ version, questions }) => [
    isCount(version) && text.version(version),
    isCount(questions) && text.questions(questions),
  ],
  'anamnesis.template_visibility_changed': ({ active }) => [yesNo(text.templateUse, active)],
  'anamnesis.record_created': ({ builtinTemplate }) => [yesNo(text.builtinTemplate, builtinTemplate)],
  'anamnesis.record_updated': ({ version }) => [isCount(version) && text.version(version)],
  'anamnesis.records_rekeyed': ({ count }) => [isCount(count) && text.rekeyed(count)],
  // O valor novo de "ativo" já está na ação (restaurou ou desativou): o detalhe só diz o resto.
  'stock.item_created': ({ quantity, unit, usage, priced }) => [
    isCount(quantity) && Object.hasOwn(UNITS, unit) && text.stockQuantity(quantity, UNITS[unit]),
    isCount(usage) && usage > 0 && text.stockLinked(usage),
    priced === true && text.stockPriced,
  ],
  'stock.restocked': ({ quantity, priceChanged }) => [
    isCount(quantity) && text.stockArrived(quantity),
    priceChanged === true && text.stockPriceChanged,
  ],
  'stock.corrected': ({ delta, reason }) => [
    Number.isInteger(delta) && delta !== 0 && (delta > 0 ? text.stockDelta.more(delta) : text.stockDelta.less(-delta)),
    known(text.stockReasons, reason),
  ],
  'stock.item_updated': ({ fields, active }) =>
    changed(
      fieldNames(Array.isArray(fields) && typeof active === 'boolean' ? fields.filter((field) => field !== 'active') : fields, text.stockFields),
    ),
  'stock.item_removed': ({ outcome }) => [known(text.stockRemoval, outcome)],
  'stock.event_recorded': ({ kind }) => [known(text.stockKinds, kind)],
  'stock.event_undone': ({ kind }) => [known(text.stockKinds, kind)],
  'settings.service_updated': ({ fields }) => changed(fieldNames(fields, text.settingsFields)),
  'settings.working_hours_updated': ({ periodCount }) => [isCount(periodCount) && text.weekPeriods(periodCount)],
  'finance.entry_deleted': entryKind,
  'finance.income_reported': (details) => [
    transition(details),
    typeof details.corrected === 'boolean' && (details.corrected ? text.corrected : text.reported),
    ...stockDiscount(details),
  ],
}

// Todas as mudanças de estado de uma consulta guardam só o "de" e o "para".
for (const action of ['confirmed', 'declined', 'approved', 'rejected', 'withdrawn', 'cancelled', 'completed', 'no_show']) {
  DETAILS[`appointment.${action}`] = (details) => [transition(details)]
}

// Concluir também desconta do estoque: quantos produtos e se faltou algum.
DETAILS['appointment.completed'] = (details) => [transition(details), ...stockDiscount(details)]

// `finance.entry_deleted` devolve um texto só; os demais, uma lista de pedaços.
const asList = (value) => (Array.isArray(value) ? value : [value])

// "Maria Souza (recepção)": o nome e, quando a API manda, o perfil em palavras.
function describeActor(actor) {
  if (!actor) {
    return auditContent.system
  }

  const role = known(auditContent.roles, actor.role)

  return role ? `${actor.name} (${role})` : actor.name
}

// A recepção que apaga um bloqueio da proprietária merece a frase inteira (o plano pede isso).
const isReceptionDeletingOwnerBlock = (event) =>
  event.action === 'block.deleted' && event.actor?.role === 'RECEPTION' && event.details?.blockCreatedByRole === 'OWNER'

// As ações sobre OUTRA conta da equipe dizem de quem é, quando o nome está à mão (o servidor só grava o
// id da conta). Sem o nome, o texto genérico de `auditContent.actions` vale.
function describeTarget(event, staffNames) {
  const name = staffNames?.get(event.entityId)
  const build = name ? known(auditContent.withTarget, event.action) : null

  return build ? build(name) : null
}

/**
 * { action, who, detail }: o que a tela mostra de um evento. `detail` é null quando não há o que
 * dizer. `staffNames` (Map de id para nome, opcional) completa as ações sobre contas da equipe.
 */
export function describeAuditEvent(event, { staffNames } = {}) {
  // Alterar um produto com o valor novo de "ativo" nos detalhes é restaurar ou desativar.
  const stockActive = event.action === 'stock.item_updated' ? yesNo(auditContent.stockActive, event.details?.active) : null

  const build = known(DETAILS, event.action)
  const ownerBlock = isReceptionDeletingOwnerBlock(event)
  // Nesse caso o detalhe "Bloqueio criado pela proprietária" já está na frase da ação.
  const details = ownerBlock ? { ...event.details, blockCreatedByRole: null } : event.details
  const parts = build && details ? asList(build(details)).filter(Boolean) : []

  return {
    action:
      describeTarget(event, staffNames) ??
      stockActive ??
      (ownerBlock ? auditContent.receptionDeletedOwnerBlock : (known(auditContent.actions, event.action) ?? auditContent.unknownAction)),
    who: describeActor(event.actor),
    detail: parts.length > 0 ? parts.join(' · ') : null,
  }
}
