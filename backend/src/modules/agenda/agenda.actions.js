import { TRANSITION_ACTIONS, evaluateTransition } from "../appointments/appointmentStatus.js";
import { hasPermission } from "../staff/staff.permissions.js";

// Permissao exigida por acao (a mesma de staff.permissions.js, secoes 3.3 e 17.2 do plano). Quem
// tem a permissao e a EFETIVA da pessoa (staff.permissions, lida do banco na requisicao).
export const ACTION_PERMISSION = Object.freeze({
  confirm: "requests.review",
  decline: "requests.review",
  approve: "offsite.review",
  reject: "offsite.review",
  withdraw: "offsite.withdraw",
  cancel: "appointments.cancel",
  complete: "outcome.mark",
  noShow: "outcome.mark",
  reopen: "outcome.reopen",
});

// Acoes que o painel pode oferecer para esta consulta, a esta pessoa, agora: perfil + estado +
// relogio. So orienta os botoes: a rota de cada acao confere tudo de novo.
//
// `reportIncome` (informar o valor recebido) so existe para quem tem finance.manage (a
// proprietaria) e depende SO do estado e do relogio, nunca de haver lancamento: a recepcao nao
// recebe nada que varie com o dinheiro.
export function allowedActionsFor(appointment, staff, now) {
  const actions = TRANSITION_ACTIONS.filter((action) => {
    if (!hasPermission(staff, ACTION_PERMISSION[action])) return false;
    // Retirar vale so para o proprio registro (conferido de novo no service).
    if (action === "withdraw" && appointment.createdByStaffId !== staff.id) return false;
    return evaluateTransition(action, appointment, now).ok;
  });

  const started = now.getTime() >= appointment.startsAt.getTime();
  const canReport =
    appointment.status === "COMPLETED" || (appointment.status === "CONFIRMED" && started);
  if (canReport && hasPermission(staff, "finance.manage")) actions.push("reportIncome");

  return actions;
}
