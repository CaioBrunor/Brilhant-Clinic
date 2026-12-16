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
    expect(describeIt('stock.item_created', null)).toMatchObject({ action: 'Adicionou um produto ao estoque', detail: null })
    expect(describeIt('stock.item_updated', { fields: ['name', 'active'] }).detail).toBe('Alterou: nome, ativo')
    expect(describeIt('stock.item_removed', { outcome: 'ARCHIVED' })).toMatchObject({ action: 'Removeu um produto do estoque', detail: 'Guardado' })
    expect(describeIt('stock.item_removed', { outcome: 'DELETED' }).detail).toBe('Apagado')
    expect(describeIt('stock.item_removed', { outcome: 'OUTRO' }).detail).toBeNull()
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

describe('describeAuditEvent: ampliação de 2026-12-07', () => {
  const staffNames = new Map([['t1', 'Joana Lima']])
  const withTarget = (action, details) => describeAuditEvent(event(action, details, { entityId: 't1' }), { staffNames })

  it('permissões: de quem e o que ligou e desligou, em palavras da tela', () => {
    expect(withTarget('staff.permissions_changed', { granted: ['stock.manage', 'anamnesis.view'], revoked: ['blocks.manage'] })).toMatchObject({
      action: 'Mudou as permissões de Joana Lima',
      detail: 'Ligou: cuidar do estoque, ver anamneses · Desligou: bloquear dias e horários',
    })
  })

  it('permissões: sem o nome da pessoa, o texto genérico; chave desconhecida não aparece', () => {
    const result = describeIt('staff.permissions_changed', { granted: ['finance.view', 'stock.manage'], revoked: [] })

    expect(result.action).toBe('Mudou as permissões de uma pessoa da recepção')
    expect(result.detail).toBe('Ligou: cuidar do estoque')
    expect(JSON.stringify(result)).not.toMatch(/finance/)
  })

  it('gasto fixo: cadastrar, alterar, encerrar e apagar, sem valores', () => {
    expect(describeIt('finance.fixed_expense_created', { marketing: true, generatedMonths: 3 })).toMatchObject({
      action: 'Cadastrou um gasto fixo',
      detail: 'Gasto com divulgação · 3 meses lançados',
    })
    expect(describeIt('finance.fixed_expense_created', { marketing: false, generatedMonths: 1 }).detail).toBe('1 mês lançado')
    expect(describeIt('finance.fixed_expense_updated', { fields: ['amountCents', 'dayOfMonth', 'endMonth', 'segredo'] })).toMatchObject({
      action: 'Alterou um gasto fixo',
      detail: 'Alterou: valor, dia do mês, mês de fim',
    })
    expect(describeIt('finance.fixed_expense_ended', { removedCurrentMonth: true })).toMatchObject({
      action: 'Encerrou um gasto fixo',
      detail: 'Tirou o mês atual da lista',
    })
    expect(describeIt('finance.fixed_expense_ended', { removedCurrentMonth: false }).detail).toBeNull()
    expect(describeIt('finance.fixed_expense_deleted', { removedEntries: 4 })).toMatchObject({
      action: 'Apagou um gasto fixo',
      detail: '4 lançamentos apagados',
    })
    expect(describeIt('finance.fixed_expense_deleted', { removedEntries: 1 }).detail).toBe('1 lançamento apagado')
  })

  it('configurações: as regiões do rosto aparecem como campo alterado', () => {
    expect(describeIt('settings.service_updated', { fields: ['faceRegions', 'priceCents'] }).detail).toBe('Alterou: regiões do rosto, preço')
  })

  it('anamnese: modelos, sem título nem pergunta', () => {
    expect(describeIt('anamnesis.template_created', { questions: 12 })).toMatchObject({ action: 'Criou um modelo de anamnese', detail: '12 perguntas' })
    expect(describeIt('anamnesis.template_updated', { version: 3, questions: 1 })).toMatchObject({
      action: 'Alterou um modelo de anamnese',
      detail: 'Versão 3 · 1 pergunta',
    })
    expect(describeIt('anamnesis.template_visibility_changed', { active: true })).toMatchObject({
      action: 'Mudou o uso de um modelo de anamnese',
      detail: 'Em uso',
    })
    expect(describeIt('anamnesis.template_visibility_changed', { active: false }).detail).toBe('Fora de uso')
    expect(describeIt('anamnesis.template_reviewed', null)).toMatchObject({ action: 'Marcou um modelo de anamnese como revisado', detail: null })
  })

  it('anamnese: ficha preenchida, editada e vista; a leitura não diz nada do conteúdo', () => {
    expect(describeIt('anamnesis.record_created', { appointmentId: 'a1', builtinTemplate: true })).toMatchObject({
      action: 'Preencheu uma anamnese',
      detail: 'Modelo pronto',
    })
    expect(describeIt('anamnesis.record_created', { appointmentId: 'a1', builtinTemplate: false }).detail).toBe('Modelo próprio')
    expect(describeIt('anamnesis.record_updated', { appointmentId: 'a1', version: 2 })).toMatchObject({ action: 'Editou uma anamnese', detail: 'Versão 2' })

    const viewed = describeIt('anamnesis.record_viewed', { appointmentId: 'a1' })

    expect(viewed).toMatchObject({ action: 'Viu uma anamnese', detail: null })
    expect(JSON.stringify(viewed)).not.toMatch(/a1/)
    expect(describeIt('anamnesis.records_rekeyed', { count: 5 })).toMatchObject({ action: 'Recifrou as anamneses', detail: '5 fichas' })
  })

  it('estoque: o valor novo de "ativo" diz se o produto foi restaurado ou desativado', () => {
    expect(describeIt('stock.item_updated', { fields: ['active'], active: true })).toMatchObject({
      action: 'Restaurou um produto',
      detail: null,
    })
    expect(describeIt('stock.item_updated', { fields: ['active'], active: false })).toMatchObject({
      action: 'Desativou um produto',
      detail: null,
    })
  })

  it('estoque: restaurar junto com outra mudança mostra só a outra mudança no detalhe', () => {
    expect(describeIt('stock.item_updated', { fields: ['name', 'active'], active: true })).toMatchObject({
      action: 'Restaurou um produto',
      detail: 'Alterou: nome',
    })
  })

  it('estoque: sem o valor de "ativo", é a alteração comum', () => {
    expect(describeIt('stock.item_updated', { fields: ['name'] })).toMatchObject({
      action: 'Alterou um produto do estoque',
      detail: 'Alterou: nome',
    })
  })
})

describe('describeAuditEvent: estoque com quantidade (2026-12-13)', () => {
  it('adicionar produto: quantidade, unidade e procedimentos ligados, nunca o valor', () => {
    expect(describeIt('stock.item_created', { quantity: 50, unit: 'frasco', usage: 2, priced: true })).toMatchObject({
      action: 'Adicionou um produto ao estoque',
      detail: '50 frascos · Ligado a 2 procedimentos · Com valor informado',
    })
    expect(describeIt('stock.item_created', { quantity: 1, unit: 'caixa', usage: 1, priced: false }).detail).toBe(
      '1 caixa · Ligado a 1 procedimento',
    )
    expect(describeIt('stock.item_created', { quantity: 0, unit: 'par', usage: 0, priced: false }).detail).toBe('0 pares')
  })

  it('produto antigo (sem os detalhes novos): só a ação', () => {
    expect(describeIt('stock.item_created', null)).toMatchObject({ action: 'Adicionou um produto ao estoque', detail: null })
  })

  it('alterar produto: a unidade, o valor e os procedimentos aparecem como campos, sem o valor', () => {
    expect(describeIt('stock.item_updated', { fields: ['name', 'unit', 'unitPriceCents', 'usage'] }).detail).toBe(
      'Alterou: nome, unidade, valor, procedimentos ligados',
    )
  })

  it('repor: quanto chegou e se o valor mudou (nunca o valor)', () => {
    expect(describeIt('stock.restocked', { quantity: 50, priceChanged: true })).toMatchObject({
      action: 'Repôs um produto do estoque',
      detail: 'Chegaram 50 · Valor atualizado',
    })
    expect(describeIt('stock.restocked', { quantity: 1, priceChanged: false }).detail).toBe('Chegou 1')
  })

  it('corrigir: a variação com palavra (a mais, a menos) e o motivo', () => {
    expect(describeIt('stock.corrected', { delta: -2, reason: 'COUNT' })).toMatchObject({
      action: 'Corrigiu a quantidade de um produto',
      detail: '2 a menos · Contagem',
    })
    expect(describeIt('stock.corrected', { delta: 3, reason: 'LOSS' }).detail).toBe('3 a mais · Perda ou quebra')
    expect(describeIt('stock.corrected', { delta: 1, reason: 'OUTRA' }).detail).toBe('1 a mais')
  })

  it('concluir ou informar valor: quantos produtos descontou e se faltou algum', () => {
    expect(describeIt('appointment.completed', { from: 'CONFIRMED', to: 'COMPLETED', stockItems: 2, stockShortfall: true }).detail).toBe(
      'Confirmada → Realizada · Descontou 2 produtos do estoque · Faltou produto',
    )
    expect(describeIt('appointment.completed', { from: 'CONFIRMED', to: 'COMPLETED', stockItems: 1, stockShortfall: false }).detail).toBe(
      'Confirmada → Realizada · Descontou 1 produto do estoque',
    )
    expect(describeIt('finance.income_reported', { from: 'CONFIRMED', to: 'COMPLETED', corrected: false, stockItems: 1, stockShortfall: false }).detail).toBe(
      'Confirmada → Realizada · Valor informado · Descontou 1 produto do estoque',
    )
  })

  it('sem os detalhes de estoque, o detalhe é o de hoje', () => {
    expect(describeIt('appointment.completed', { from: 'CONFIRMED', to: 'COMPLETED' }).detail).toBe('Confirmada → Realizada')
  })

  it('reabrir: devolveu quantos produtos ao estoque', () => {
    expect(describeIt('appointment.reopened', { from: 'COMPLETED', to: 'CONFIRMED', stockReturned: 2 }).detail).toBe(
      'Realizada → Confirmada · Devolveu 2 produtos ao estoque',
    )
    expect(describeIt('appointment.reopened', { from: 'COMPLETED', to: 'CONFIRMED', stockReturned: 0 }).detail).toBe('Realizada → Confirmada')
  })

  it('os registros antigos de "Acabou" e "Reposto" continuam com texto', () => {
    expect(describeIt('stock.event_recorded', { kind: 'RAN_OUT' })).toMatchObject({ action: 'Registrou no estoque', detail: 'Acabou' })
    expect(describeIt('stock.event_undone', { kind: 'RESTOCKED' })).toMatchObject({ action: 'Desfez um registro do estoque', detail: 'Reposto' })
  })
})

