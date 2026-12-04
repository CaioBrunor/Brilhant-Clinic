import { clinicTimeOf } from "../../utils/clinicTime.js";

// Dia inteiro = comeca e termina a meia-noite local. Um bloqueio com horario termina no mesmo dia
// (o fim e ate 23:45), entao nunca confunde com dia inteiro.
export const isAllDay = (row) =>
  clinicTimeOf(row.startsAt) === "00:00" && clinicTimeOf(row.endsAt) === "00:00";

// O motivo e interno (nunca vai ao paciente), mas a equipe o ve.
export function toBlockView(row) {
  return {
    id: row.id,
    professionalId: row.professionalId,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    allDay: isAllDay(row),
    reason: row.reason,
    createdAt: row.createdAt.toISOString(),
  };
}
