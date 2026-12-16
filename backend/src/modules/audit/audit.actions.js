import { z } from "zod";
import { PROFILE_IMAGE_MAX_BYTES, PROFILE_IMAGE_TYPES } from "../../utils/profileImage.js";
import { GRANTABLE_PERMISSIONS } from "../staff/staff.permissions.js";
import { CORRECTION_REASONS, MAX_QUANTITY, STOCK_UNITS } from "../stock/stock.policy.js";

// Lista FECHADA de acoes de auditoria. Cada uma declara:
//   entityType: tipo da entidade afetada;
//   details:    esquema Zod .strict() dos detalhes (ou null: a acao nao tem detalhes). Uma chave
//               fora do esquema faz a gravacao falhar. NUNCA nome, telefone, e-mail, motivo,
//               descricao, senha, codigo ou token;
//   ip:         true so nos eventos de entrada da equipe (D21).
// Acrescentar uma acao nao exige migration (a coluna e texto).
const count = z.number().int().min(1).max(100000);
const status = z.enum([
  "REQUESTED",
  "PENDING_APPROVAL",
  "CONFIRMED",
  "COMPLETED",
  "NO_SHOW",
  "CANCELLED",
  "DECLINED",
]);
// Mudanca de estado de uma consulta: so os dois estados, nunca o paciente.
const transition = z.strictObject({ from: status, to: status });
const appointment = (details) => ({ entityType: "appointment", details, ip: false });
// Estoque consumido na conclusao (18.5): quantos produtos foram descontados e se faltou algum. So
// numeros; aparecem quando a consulta consumiu algo.
const stockConsumed = {
  stockItems: z.number().int().min(1).max(1000).optional(),
  stockShortfall: z.boolean().optional(),
};

export const AUDIT_ACTIONS = {
  // Entrada
  "staff.login": {
    entityType: "staff_user",
    details: z.strictObject({ recoveryCode: z.boolean() }),
    ip: true,
  },
  // Linha agregada: quantas recusas houve desde a entrada anterior (so o numero).
  "staff.login_refused": {
    entityType: "staff_user",
    details: z.strictObject({ count }),
    ip: true,
  },
  "staff.lockout": {
    entityType: "staff_user",
    details: z.strictObject({ reason: z.enum(["EMAIL", "CODE_FAILURES"]) }),
    ip: true,
  },
  "staff.recovery_code_used": {
    entityType: "staff_user",
    details: z.strictObject({ remaining: z.number().int().min(0).max(10) }),
    ip: false,
  },
  "staff.setup_completed": { entityType: "staff_user", details: null, ip: true },
  // Conta
  "staff.password_changed": { entityType: "staff_user", details: null, ip: false },
  "staff.recovery_codes_regenerated": { entityType: "staff_user", details: null, ip: false },
  "staff.sessions_revoked": {
    entityType: "staff_user",
    details: z.strictObject({ count: z.number().int().min(0).max(100) }),
    ip: false,
  },
  // Foto de perfil da propria pessoa: so o tipo e o tamanho, nunca o conteudo. Remover nao tem
  // detalhes e so e gravado quando havia foto.
  "staff.photo_updated": {
    entityType: "staff_user",
    details: z.strictObject({
      mimeType: z.enum(PROFILE_IMAGE_TYPES),
      byteSize: z.number().int().min(1).max(PROFILE_IMAGE_MAX_BYTES),
    }),
    ip: false,
  },
  "staff.photo_removed": { entityType: "staff_user", details: null, ip: false },
  // Provisionamento (script no servidor ou, nas proximas fatias, o painel da proprietaria)
  "staff.owner_created": {
    entityType: "staff_user",
    details: z.strictObject({ via: z.enum(["SCRIPT"]) }),
    ip: false,
  },
  "staff.access_reset": {
    entityType: "staff_user",
    details: z.strictObject({ via: z.enum(["SCRIPT", "PANEL"]) }),
    ip: true,
  },
  // Agenda (fase 4, fatia B2)
  "appointment.confirmed": appointment(transition),
  "appointment.declined": appointment(transition),
  "appointment.approved": appointment(transition),
  "appointment.rejected": appointment(transition),
  "appointment.withdrawn": appointment(transition),
  "appointment.cancelled": appointment(transition),
  "appointment.completed": appointment(z.strictObject({ from: status, to: status, ...stockConsumed })),
  "appointment.no_show": appointment(transition),
  // Reabrir apaga o ganho ligado (se havia): so o fato, nunca o valor.
  // Tambem devolve ao estoque o que a consulta consumiu (`stockReturned` = quantos produtos).
  "appointment.reopened": appointment(
    z.strictObject({
      from: status,
      to: status,
      incomeRemoved: z.boolean(),
      stockReturned: z.number().int().min(1).max(1000).optional(),
      // A devolucao foi cortada no teto de 99.999 (so o fato, nunca quantidades nem nomes).
      stockClipped: z.boolean().optional(),
    }),
  ),
  "appointment.offsite_created": appointment(
    z.strictObject({ to: status, source: z.literal("OFFSITE"), outsideHours: z.boolean() }),
  ),
  // Bloqueios: o motivo e interno e NUNCA entra aqui. blockCreatedByRole = perfil de quem criou o
  // bloqueio apagado (nulo se foi criado fora do painel), para a tela mostrar "A recepcao apagou
  // um bloqueio da proprietaria".
  "block.created": {
    entityType: "schedule_block",
    details: z.strictObject({ allDay: z.boolean(), conflicts: z.number().int().min(0).max(100000) }),
    ip: false,
  },
  "block.deleted": {
    entityType: "schedule_block",
    details: z.strictObject({
      allDay: z.boolean(),
      blockCreatedByRole: z.enum(["OWNER", "RECEPTION"]).nullable(),
    }),
    ip: false,
  },

  // Financeiro (fatia B3). O VALOR nunca entra na auditoria: so o fato e os nomes dos campos.
  "finance.entry_created": {
    entityType: "finance_entry",
    details: z.strictObject({ kind: z.enum(["INCOME", "EXPENSE"]), marketing: z.boolean() }),
    ip: false,
  },
  "finance.entry_updated": {
    entityType: "finance_entry",
    details: z.strictObject({
      fields: z
        .array(z.enum(["kind", "amountCents", "occurredOn", "category", "description", "marketing"]))
        .min(1),
    }),
    ip: false,
  },
  "finance.entry_deleted": {
    entityType: "finance_entry",
    details: z.strictObject({ kind: z.enum(["INCOME", "EXPENSE"]) }),
    ip: false,
  },
  // Valor da consulta informado (ou corrigido). A entidade e a consulta.
  "finance.income_reported": {
    entityType: "appointment",
    details: z.strictObject({ from: status, to: status, corrected: z.boolean(), ...stockConsumed }),
    ip: false,
  },

  // Estoque (fatia B4 e secao 18): so numeros e nomes de campos; nunca nome de produto, valor nem
  // paciente. `usage` = quantos procedimentos usam o produto; `priced` = veio valor (nunca o valor).
  "stock.item_created": {
    entityType: "stock_item",
    details: z.strictObject({
      quantity: z.number().int().min(0).max(MAX_QUANTITY),
      unit: z.enum(STOCK_UNITS),
      usage: z.number().int().min(0).max(30),
      priced: z.boolean(),
    }),
    ip: false,
  },
  "stock.item_updated": {
    entityType: "stock_item",
    // `active` = o valor novo, quando o campo mudou: sem ele a tela nao distingue "Restaurou um
    // produto" (true) de "Desativou" (false).
    details: z.strictObject({
      fields: z.array(z.enum(["name", "active", "unit", "unitPriceCents", "usage"])).min(1),
      active: z.boolean().optional(),
    }),
    ip: false,
  },
  // Remover produto: DELETED (nunca teve registro, apagado) ou ARCHIVED (guardado como inativo).
  "stock.item_removed": {
    entityType: "stock_item",
    details: z.strictObject({ outcome: z.enum(["DELETED", "ARCHIVED"]) }),
    ip: false,
  },
  // Reposicao e correcao de quantidade (18.5): so a quantidade, a diferenca e o motivo da lista.
  "stock.restocked": {
    entityType: "stock_item",
    details: z.strictObject({ quantity: z.number().int().min(1).max(MAX_QUANTITY), priceChanged: z.boolean() }),
    ip: false,
  },
  "stock.corrected": {
    entityType: "stock_item",
    details: z.strictObject({
      delta: z.number().int().min(-MAX_QUANTITY).max(MAX_QUANTITY),
      reason: z.enum(CORRECTION_REASONS),
    }),
    ip: false,
  },
  // Deixaram de ser gravadas (secao 18): ficam na lista para os registros antigos aparecerem.
  "stock.event_recorded": {
    entityType: "stock_item",
    details: z.strictObject({ kind: z.enum(["RAN_OUT", "RESTOCKED"]) }),
    ip: false,
  },
  "stock.event_undone": {
    entityType: "stock_item",
    details: z.strictObject({ kind: z.enum(["RAN_OUT", "RESTOCKED"]) }),
    ip: false,
  },

  // Equipe (fatia B5). O convite e a desativacao aparecem so como fato: nome e e-mail ficam na conta.
  "staff.invited": { entityType: "staff_user", details: null, ip: false },
  "staff.disabled": { entityType: "staff_user", details: null, ip: false },
  // Configuracoes (fatia B6): so os NOMES dos campos, nunca preco, duracao nem horas.
  "settings.service_updated": {
    entityType: "service",
    details: z.strictObject({
      fields: z.array(z.enum(["durationMinutes", "priceCents", "active", "faceRegions"])).min(1),
    }),
    ip: false,
  },
  "settings.working_hours_updated": {
    entityType: "professional",
    details: z.strictObject({ periodCount: z.number().int().min(0).max(1000) }),
    ip: false,
  },

  // Permissoes por pessoa da recepcao (2026-12-07, secao 17.2): so quais das 8 liberaveis ligou e
  // desligou, ao menos uma mudanca. A entidade e a pessoa alterada.
  "staff.permissions_changed": {
    entityType: "staff_user",
    details: z
      .strictObject({
        granted: z.array(z.enum(GRANTABLE_PERMISSIONS)).max(GRANTABLE_PERMISSIONS.length),
        revoked: z.array(z.enum(GRANTABLE_PERMISSIONS)).max(GRANTABLE_PERMISSIONS.length),
      })
      .refine((value) => value.granted.length + value.revoked.length > 0),
    ip: false,
  },

  // Gasto fixo (secao 17.3). Valor, categoria e descricao NUNCA entram: so o fato e os nomes dos campos.
  "finance.fixed_expense_created": {
    entityType: "fixed_expense",
    details: z.strictObject({ marketing: z.boolean(), generatedMonths: z.number().int().min(0).max(120) }),
    ip: false,
  },
  // "Encerrar" pelo PATCH com endMonth cai aqui (campo endMonth); pelo botao, em fixed_expense_ended.
  "finance.fixed_expense_updated": {
    entityType: "fixed_expense",
    details: z.strictObject({
      fields: z
        .array(z.enum(["category", "description", "amountCents", "dayOfMonth", "marketing", "endMonth"]))
        .min(1),
    }),
    ip: false,
  },
  // "Encerrar" pelo botao: o gasto entra pela ultima vez no mes atual (nada e removido). So o fato.
  "finance.fixed_expense_ended": { entityType: "fixed_expense", details: null, ip: false },
  "finance.fixed_expense_deleted": {
    entityType: "fixed_expense",
    details: z.strictObject({ removedEntries: z.number().int().min(0).max(1000) }),
    ip: false,
  },

  // Anamnese (secao 17.5): dado de saude. So ids, versoes e numeros: titulo, enunciado e resposta
  // NUNCA entram. Gravadas pelo modulo anamnesis; os esquemas ficam aqui por ser o catalogo unico.
  "anamnesis.template_created": {
    entityType: "anamnesis_template",
    details: z.strictObject({ questions: z.number().int().min(1).max(40) }),
    ip: false,
  },
  "anamnesis.template_updated": {
    entityType: "anamnesis_template",
    details: z.strictObject({
      version: z.number().int().min(1).max(1000000),
      questions: z.number().int().min(1).max(40),
    }),
    ip: false,
  },
  "anamnesis.template_visibility_changed": {
    entityType: "anamnesis_template",
    details: z.strictObject({ active: z.boolean() }),
    ip: false,
  },
  "anamnesis.template_reviewed": { entityType: "anamnesis_template", details: null, ip: false },
  "anamnesis.record_created": {
    entityType: "anamnesis_record",
    details: z.strictObject({ appointmentId: z.uuid(), builtinTemplate: z.boolean() }),
    ip: false,
  },
  "anamnesis.record_updated": {
    entityType: "anamnesis_record",
    details: z.strictObject({ appointmentId: z.uuid(), version: z.number().int().min(1).max(1000000) }),
    ip: false,
  },
  // Cada leitura do conteudo (inclusive a da impressao) grava esta linha na mesma transacao.
  "anamnesis.record_viewed": {
    entityType: "anamnesis_record",
    details: z.strictObject({ appointmentId: z.uuid() }),
    ip: false,
  },
  // Eliminacao de uma ficha (script no servidor, por decisao juridica): autor nulo, so a consulta.
  "anamnesis.record_deleted": {
    entityType: "anamnesis_record",
    details: z.strictObject({ appointmentId: z.uuid() }),
    ip: false,
  },
  // Script de troca de chave: sem entity_id e sem autor (nulo = script); so o total.
  "anamnesis.records_rekeyed": {
    entityType: "anamnesis_record",
    details: z.strictObject({ count: z.number().int().min(0).max(1000000) }),
    ip: false,
  },
};
