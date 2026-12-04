// Estados do agendamento e a maquina de transicoes (docs/painel-administrativo.md, secao 4).
// Puro: sem banco e sem relogio proprio (o `now` entra como argumento). O banco nao impoe a
// maquina; quem a aplica e o service, com atualizacao condicional na mesma transacao.

// Disponibilidade e conflito de horario: quem segura o horario.
export const SLOT_HOLDING_STATUSES = Object.freeze(["REQUESTED", "PENDING_APPROVAL", "CONFIRMED"]);

// "Proximas" do paciente, limite de 2 ativos, canCancel e cancelamento pelo paciente. O
// PENDING_APPROVAL nunca chega a um paciente (nao tem conta).
export const PATIENT_ACTIVE_STATUSES = Object.freeze(["REQUESTED", "CONFIRMED"]);

// Conflito de uma consulta registrada por fora: as realizadas tambem contam (o registro pode ser
// de algo que ja aconteceu) e a falta NAO impede (ela pode ter atendido outra pessoa no horario).
export const OFFSITE_CONFLICT_STATUSES = Object.freeze([...SLOT_HOLDING_STATUSES, "COMPLETED"]);

// timing: "afterStart" = so a partir do inicio da consulta (resultado); "beforeStart" = so antes.
const RULES = {
  confirm: { from: ["REQUESTED"], to: "CONFIRMED" },
  decline: { from: ["REQUESTED"], to: "DECLINED" },
  approve: { from: ["PENDING_APPROVAL"], to: "CONFIRMED" },
  reject: { from: ["PENDING_APPROVAL"], to: "DECLINED" },
  withdraw: { from: ["PENDING_APPROVAL"], to: "CANCELLED", cancelledBy: "CLINIC" },
  cancel: { from: ["CONFIRMED"], to: "CANCELLED", cancelledBy: "CLINIC", timing: "beforeStart" },
  complete: { from: ["CONFIRMED"], to: "COMPLETED", timing: "afterStart" },
  noShow: { from: ["CONFIRMED"], to: "NO_SHOW", timing: "afterStart" },
  reopen: { from: ["COMPLETED", "NO_SHOW"], to: "CONFIRMED" },
};

export const TRANSITION_ACTIONS = Object.freeze(Object.keys(RULES));

// Devolve { ok: true, from, to, cancelledBy? } ou { ok: false, code }, com code
// INVALID_TRANSITION (estado errado ou momento errado) ou OUTCOME_TOO_EARLY (resultado antes do
// inicio). "Apos o inicio" = agora >= startsAt. O estado errado vence o horario.
export function evaluateTransition(action, { status, startsAt }, now) {
  const rule = RULES[action];
  if (!rule || !rule.from.includes(status)) return { ok: false, code: "INVALID_TRANSITION" };

  const started = now.getTime() >= startsAt.getTime();
  if (rule.timing === "afterStart" && !started) return { ok: false, code: "OUTCOME_TOO_EARLY" };
  if (rule.timing === "beforeStart" && started) return { ok: false, code: "INVALID_TRANSITION" };

  return { ok: true, from: status, to: rule.to, cancelledBy: rule.cancelledBy };
}
