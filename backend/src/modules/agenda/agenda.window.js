import { addDays, clinicDateOf, clinicLocalToUtc } from "../../utils/clinicTime.js";
import { RECEPTION_WINDOW_FUTURE_DAYS, RECEPTION_WINDOW_PAST_DAYS } from "./agenda.policy.js";

// Janela de visibilidade (D23, contra varredura de contatos). Fecha por padrao: so a
// proprietaria nao tem limite; qualquer outro perfil (a recepcao) so ve de 60 dias atras a 180 a
// frente, em datas locais da clinica. Vale para a agenda, as pendencias, o detalhe, as acoes sobre
// uma consulta e a lista de conflitos de um bloqueio.
export function visibleDates(staff, now) {
  if (staff.role === "OWNER") return null;
  const today = clinicDateOf(now);
  return {
    from: addDays(today, -RECEPTION_WINDOW_PAST_DAYS),
    to: addDays(today, RECEPTION_WINDOW_FUTURE_DAYS),
  };
}

// A mesma janela em instantes UTC [from, to), ou null (sem limite).
export function visibleRange(staff, now) {
  const dates = visibleDates(staff, now);
  if (!dates) return null;
  return { from: clinicLocalToUtc(dates.from, 0), to: clinicLocalToUtc(addDays(dates.to, 1), 0) };
}

export const isVisible = (range, startsAt) =>
  !range || (startsAt >= range.from && startsAt < range.to);
