import { describe, expect, it } from 'vitest'
import { describeAuditEvent } from './audit.js'

const event = (action, details = null, overrides = {}) => ({
  id: 'ev1',
  action,
  actor: { id: 's2', name: 'Maria Souza', role: 'RECEPTION' },
  entityType: 'x',
  entityId: 'y',
  details,
  createdAt: '2026-11-24T15:00:00.000Z',
  ...overrides,
})

const describeIt = (action, details) => describeAuditEvent(event(action, details))

describe('describeAuditEvent: a ação em texto de equipe', () => {
  it.each([
    ['appointment.confirmed', 'Confirmou pedido'],
    ['appointment.declined', 'Recusou pedido'],
    ['appointment.no_show', 'Marcou falta'],
    ['appointment.cancelled', 'Cancelou consulta'],
    ['block.deleted', 'Apagou bloqueio'],
    ['block.created', 'Criou bloqueio'],
    ['staff.password_changed', 'Trocou a senha'],
    ['staff.setup_completed', 'Concluiu o primeiro acesso'],
    ['finance.entry_deleted', 'Apagou lançamento'],
  ])('%s vira "%s"', (action, text) => {
    expect(describeIt(action, null).action).toBe(text)
  })

  it('um código desconhecido vira "Ação registrada", nunca o código interno', () => {
    const result = describeIt('algo.novo', { name: 'Toxina' })

    expect(result.action).toBe('Ação registrada')
    expect(JSON.stringify(result)).not.toMatch(/algo|novo|Toxina/)
  })
})

describe('describeAuditEvent: o nome da conta afetada', () => {
  const staffNames = new Map([['t1', 'Joana Lima']])
  const withTarget = (action, details = null) => describeAuditEvent(event(action, details, { entityId: 't1' }), { staffNames })

  it('convidar, desativar e redefinir dizem de quem é a conta, quando ela está na lista', () => {
    expect(withTarget('staff.invited').action).toBe('Convidou Joana Lima para a recepção')
    expect(withTarget('staff.disabled').action).toBe('Desativou a conta de Joana Lima')
    expect(withTarget('staff.access_reset', { via: 'PANEL' })).toMatchObject({ action: 'Redefiniu o acesso de Joana Lima', detail: 'Pelo painel' })
  })

  it('conta que não está na lista (ou sem lista): mantém o texto genérico', () => {
    const lost = (action) => describeAuditEvent(event(action, null, { entityId: 'outra' }), { staffNames })

    expect(lost('staff.invited').action).toBe('Convidou uma pessoa para a recepção')
    expect(lost('staff.disabled').action).toBe('Desativou uma conta da equipe')
    expect(describeAuditEvent(event('staff.disabled', null, { entityId: 't1' })).action).toBe('Desativou uma conta da equipe')
  })

  it('só essas três ações usam o nome: entrar, trocar a senha etc. continuam como estão', () => {
    expect(withTarget('staff.password_changed').action).toBe('Trocou a senha')
    expect(withTarget('staff.login', { recoveryCode: false }).action).toBe('Entrou no painel')
  })
})

describe('describeAuditEvent: quem', () => {
  it('o nome de quem agiu e o perfil, em palavras', () => {
    expect(describeAuditEvent(event('block.created', { allDay: true, conflicts: 0 })).who).toBe('Maria Souza (recepção)')
    expect(describeAuditEvent(event('block.created', { allDay: true, conflicts: 0 }, { actor: { id: 's1', name: 'Brunna Emanuelly', role: 'OWNER' } })).who).toBe('Brunna Emanuelly (proprietária)')
  })

  it('sem o perfil na resposta, só o nome (nunca "undefined")', () => {
    expect(describeAuditEvent(event('block.created', { allDay: true, conflicts: 0 }, { actor: { id: 's2', name: 'Maria Souza', role: null } })).who).toBe('Maria Souza')
  })

  it('sem autor (script ou tentativa sem conta): "Sistema"', () => {
    expect(describeAuditEvent(event('staff.login_refused', { count: 2 }, { actor: null })).who).toBe('Sistema')
  })
})

describe('describeAuditEvent: o detalhe em palavras', () => {
  it('mudança de estado: "Aguardando confirmação → Confirmada"', () => {
    expect(describeIt('appointment.confirmed', { from: 'REQUESTED', to: 'CONFIRMED' }).detail).toBe('Aguardando confirmação → Confirmada')
  })

  it('estado que não existe não aparece cru: sem detalhe', () => {
    expect(describeIt('appointment.confirmed', { from: 'XYZ', to: 'CONFIRMED' }).detail).toBeNull()
  })

  it('reabrir: a mudança de estado e que o valor foi removido (nunca o valor)', () => {
    expect(describeIt('appointment.reopened', { from: 'COMPLETED', to: 'CONFIRMED', incomeRemoved: true }).detail).toBe(
      'Realizada → Confirmada · Valor da consulta removido',
    )
    expect(describeIt('appointment.reopened', { from: 'COMPLETED', to: 'CONFIRMED', incomeRemoved: false }).detail).toBe('Realizada → Confirmada')
  })

  it('consulta por fora: o estado e, se foi o caso, "Fora do horário de atendimento"', () => {
    expect(describeIt('appointment.offsite_created', { to: 'PENDING_APPROVAL', source: 'OFFSITE', outsideHours: true }).detail).toBe(
      'Aguardando aprovação · Fora do horário de atendimento',
    )
    expect(describeIt('appointment.offsite_created', { to: 'PENDING_APPROVAL', source: 'OFFSITE', outsideHours: false }).detail).toBe('Aguardando aprovação')
  })

  it('bloqueio criado: dia inteiro ou período e as consultas que ele atinge', () => {
    expect(describeIt('block.created', { allDay: true, conflicts: 2 }).detail).toBe('Dia inteiro · 2 consultas no período')
    expect(describeIt('block.created', { allDay: false, conflicts: 1 }).detail).toBe('Período · 1 consulta no período')
    expect(describeIt('block.created', { allDay: false, conflicts: 0 }).detail).toBe('Período')
  })

  it('bloqueio apagado: quem o tinha criado', () => {
    const owner = { actor: { id: 's1', name: 'Brunna Emanuelly', role: 'OWNER' } }

    expect(describeAuditEvent(event('block.deleted', { allDay: true, blockCreatedByRole: 'OWNER' }, owner)).detail).toBe('Dia inteiro · Bloqueio criado pela proprietária')
    expect(describeIt('block.deleted', { allDay: true, blockCreatedByRole: 'RECEPTION' }).detail).toBe('Dia inteiro · Bloqueio criado pela recepção')
    expect(describeIt('block.deleted', { allDay: false, blockCreatedByRole: null }).detail).toBe('Período')
  })

  it('a recepção que apaga um bloqueio da proprietária: a ação diz isso por extenso, sem repetir no detalhe', () => {
    const result = describeAuditEvent(event('block.deleted', { allDay: true, blockCreatedByRole: 'OWNER' }))

    expect(result.action).toBe('A recepção apagou um bloqueio da proprietária')
    expect(result.detail).toBe('Dia inteiro')
  })

  it('a proprietária que apaga o próprio bloqueio, ou a recepção o dela, segue como "Apagou bloqueio"', () => {
    const owner = { actor: { id: 's1', name: 'Brunna Emanuelly', role: 'OWNER' } }

    expect(describeAuditEvent(event('block.deleted', { allDay: true, blockCreatedByRole: 'OWNER' }, owner)).action).toBe('Apagou bloqueio')
    expect(describeIt('block.deleted', { allDay: true, blockCreatedByRole: 'RECEPTION' }).action).toBe('Apagou bloqueio')
  })

  it('entradas recusadas, bloqueio, código de recuperação e sessões', () => {
    expect(describeIt('staff.login_refused', { count: 3 }).detail).toBe('3 tentativas recusadas')
    expect(describeIt('staff.login_refused', { count: 1 }).detail).toBe('1 tentativa recusada')
    expect(describeIt('staff.lockout', { reason: 'EMAIL' }).detail).toBe('Muitas senhas erradas')
    expect(describeIt('staff.lockout', { reason: 'CODE_FAILURES' }).detail).toBe('Muitos códigos do app errados')
    expect(describeIt('staff.recovery_code_used', { remaining: 7 }).detail).toBe('7 códigos restantes')
    expect(describeIt('staff.recovery_code_used', { remaining: 1 }).detail).toBe('1 código restante')
    expect(describeIt('staff.sessions_revoked', { count: 2 }).detail).toBe('2 sessões encerradas')
    expect(describeIt('staff.login', { recoveryCode: true }).detail).toBe('Com código de recuperação')
    expect(describeIt('staff.login', { recoveryCode: false }).detail).toBeNull()
  })

  it('redefinição e criação da conta: "Pelo servidor" ou "Pelo painel"', () => {
    expect(describeIt('staff.access_reset', { via: 'PANEL' }).detail).toBe('Pelo painel')
    expect(describeIt('staff.access_reset', { via: 'SCRIPT' }).detail).toBe('Pelo servidor')
    expect(describeIt('staff.owner_created', { via: 'SCRIPT' }).detail).toBe('Pelo servidor')
  })

  it('financeiro: o tipo e quais campos mudaram, nunca um valor', () => {
    expect(describeIt('finance.entry_created', { kind: 'EXPENSE', marketing: true }).detail).toBe('Gasto · Gasto com divulgação')
    expect(describeIt('finance.entry_created', { kind: 'INCOME', marketing: false }).detail).toBe('Ganho')
    expect(describeIt('finance.entry_updated', { fields: ['amountCents', 'category'] }).detail).toBe('Alterou: valor, categoria')
    expect(describeIt('finance.entry_deleted', { kind: 'EXPENSE' }).detail).toBe('Gasto')
    expect(describeIt('finance.income_reported', { from: 'CONFIRMED', to: 'COMPLETED', corrected: false }).detail).toBe('Confirmada → Realizada · Valor informado')
    expect(describeIt('finance.income_reported', { from: 'COMPLETED', to: 'COMPLETED', corrected: true }).detail).toBe('Realizada → Realizada · Valor corrigido')
  })

  it('estoque: o nome do que mudou e o tipo do registro, nunca um nome de material', () => {
    expect(describeIt('stock.item_created', null)).toMatchObject({ action: 'Incluiu um item no estoque', detail: null })
    expect(describeIt('stock.item_updated', { fields: ['name', 'active'] }).detail).toBe('Alterou: nome, ativo')
    expect(describeIt('stock.event_recorded', { kind: 'RAN_OUT' })).toMatchObject({ action: 'Registrou no estoque', detail: 'Acabou' })
    expect(describeIt('stock.event_recorded', { kind: 'RESTOCKED' }).detail).toBe('Reposto')
    expect(describeIt('stock.event_undone', { kind: 'RAN_OUT' })).toMatchObject({ action: 'Desfez um registro do estoque', detail: 'Acabou' })
  })

  it('equipe: convite e desativação aparecem como fato', () => {
    expect(describeIt('staff.invited', null)).toMatchObject({ action: 'Convidou uma pessoa para a recepção', detail: null })
    expect(describeIt('staff.disabled', null)).toMatchObject({ action: 'Desativou uma conta da equipe', detail: null })
  })

  it('configurações: só os nomes dos campos e quantos períodos, nunca preço, duração nem horas', () => {
    expect(describeIt('settings.service_updated', { fields: ['priceCents', 'durationMinutes'] })).toMatchObject({ action: 'Alterou um procedimento', detail: 'Alterou: preço, duração' })
    expect(describeIt('settings.service_updated', { fields: ['active'] }).detail).toBe('Alterou: ativo')
    expect(describeIt('settings.working_hours_updated', { periodCount: 11 })).toMatchObject({ action: 'Alterou o horário de atendimento', detail: 'Semana com 11 períodos' })
    expect(describeIt('settings.working_hours_updated', { periodCount: 1 }).detail).toBe('Semana com 1 período')
    expect(describeIt('settings.working_hours_updated', { periodCount: 0 }).detail).toBe('Sem expediente')
  })

  it('campo desconhecido num detalhe de lista é ignorado, sem aparecer cru', () => {
    expect(describeIt('finance.entry_updated', { fields: ['amountCents', 'senhaDoBanco'] }).detail).toBe('Alterou: valor')
  })

  it('chaves desconhecidas nos detalhes não aparecem', () => {
    const result = describeIt('appointment.confirmed', { from: 'REQUESTED', to: 'CONFIRMED', patientName: 'Maria Silva', amountCents: 987654, ip: '10.0.0.1' })

    expect(result.detail).toBe('Aguardando confirmação → Confirmada')
    expect(JSON.stringify(result)).not.toMatch(/Maria Silva|987654|10\.0\.0\.1/)
  })

  it('sem detalhes: o detalhe é nulo', () => {
    expect(describeIt('staff.password_changed', null).detail).toBeNull()
    expect(describeIt('appointment.confirmed', {}).detail).toBeNull()
  })

  it('ação desconhecida com detalhes: nenhum detalhe aparece', () => {
    expect(describeIt('algo.novo', { from: 'REQUESTED', to: 'CONFIRMED', count: 4 }).detail).toBeNull()
  })
})
