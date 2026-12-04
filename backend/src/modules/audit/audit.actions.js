import { z } from "zod";
import { PROFILE_IMAGE_MAX_BYTES, PROFILE_IMAGE_TYPES } from "../../utils/profileImage.js";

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
  "appointment.completed": appointment(transition),
  "appointment.no_show": appointment(transition),
  // Reabrir apaga o ganho ligado (se havia): so o fato, nunca o valor.
  "appointment.reopened": appointment(
    z.strictObject({ from: status, to: status, incomeRemoved: z.boolean() }),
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
    details: z.strictObject({ from: status, to: status, corrected: z.boolean() }),
    ip: false,
  },

  // Estoque (fatia B4): so nomes de materiais; nenhum dado pessoal nem valor.
  "stock.item_created": { entityType: "stock_item", details: null, ip: false },
  "stock.item_updated": {
    entityType: "stock_item",
    details: z.strictObject({ fields: z.array(z.enum(["name", "active"])).min(1) }),
    ip: false,
  },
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
      fields: z.array(z.enum(["durationMinutes", "priceCents", "active"])).min(1),
    }),
    ip: false,
  },
  "settings.working_hours_updated": {
    entityType: "professional",
    details: z.strictObject({ periodCount: z.number().int().min(0).max(1000) }),
    ip: false,
  },
};
