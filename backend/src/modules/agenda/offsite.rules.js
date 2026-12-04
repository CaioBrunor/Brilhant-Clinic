import { clinicLocalToUtc, weekdayOf } from "../../utils/clinicTime.js";
import { overlaps } from "../availability/availability.calculator.js";

const MINUTE_MS = 60 * 1000;

// Regra pura da consulta registrada por fora (secao 5.2 do plano): converte data local + hora
// local em instantes (o fuso errado de um aparelho nao muda o horario) e confere expediente,
// bloqueios e conflito. A sobreposicao e a MESMA funcao da disponibilidade do site (`overlaps`).
//
// workingHours: [{ professionalId, weekday, startMinute, endMinute }]
// blocks / appointments: [{ professionalId, startsAt, endsAt }] (as consultas ja filtradas pelos
//   estados de OFFSITE_CONFLICT_STATUSES)
// Devolve { ok: true, startsAt, endsAt } ou { ok: false, reason }, com reason OUTSIDE_HOURS,
// BLOCKED ou OCCUPIED. `outsideHours` (so a proprietaria) dispensa SO o expediente: bloqueios e
// consultas valem sempre.

// Instantes (UTC) em que a consulta comeca e termina, a partir da data e da hora locais.
export function offsiteRange({ date, time, durationMinutes }) {
  const startMinute = Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const startsAt = clinicLocalToUtc(date, startMinute);
  return {
    startMinute,
    endMinute: startMinute + durationMinutes,
    startsAt,
    endsAt: new Date(startsAt.getTime() + durationMinutes * MINUTE_MS),
  };
}

export function resolveOffsiteSlot({
  date,
  time,
  durationMinutes,
  professionalId,
  workingHours,
  blocks,
  appointments,
  outsideHours = false,
}) {
  const { startMinute, endMinute, startsAt, endsAt } = offsiteRange({ date, time, durationMinutes });

  const weekday = weekdayOf(date);
  const insideHours = workingHours.some(
    (row) =>
      row.professionalId === professionalId &&
      row.weekday === weekday &&
      row.startMinute <= startMinute &&
      endMinute <= row.endMinute,
  );
  if (!outsideHours && !insideHours) return { ok: false, reason: "OUTSIDE_HOURS" };

  const hits = (rows) =>
    rows.some((row) => row.professionalId === professionalId && overlaps(startsAt, endsAt, row.startsAt, row.endsAt));
  if (hits(blocks)) return { ok: false, reason: "BLOCKED" };
  if (hits(appointments)) return { ok: false, reason: "OCCUPIED" };

  return { ok: true, startsAt, endsAt };
}
