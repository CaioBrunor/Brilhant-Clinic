import {
  BOOKING_WINDOW_DAYS,
  MIN_LEAD_MS,
  SLOT_STEP_MINUTES,
} from "../../config/scheduling.policy.js";
import {
  addDays,
  clinicDateOf,
  clinicLocalToUtc,
  clinicTimeOf,
  weekdayOf,
} from "../../utils/clinicTime.js";

const MINUTE_MS = 60 * 1000;

// Funcoes puras: recebem os dados ja carregados e o relogio (`now`). Nao tocam o banco.

// Primeiro e ultimo dia agendaveis, pela data local da clinica.
export function bookingWindow(now) {
  const first = clinicDateOf(now);
  return { first, last: addDays(first, BOOKING_WINDOW_DAYS) };
}

export function isInsideWindow(date, now) {
  const { first, last } = bookingWindow(now);
  return date >= first && date <= last;
}

export const overlaps = (aStart, aEnd, bStart, bEnd) => aStart < bEnd && aEnd > bStart;

// Horarios de um dia para UMA profissional. Cada periodo de atendimento gera inicios de
// SLOT_STEP_MINUTES em SLOT_STEP_MINUTES; o procedimento precisa terminar dentro do periodo
// (o intervalo do almoco e o espaco entre periodos). Omite os que ferem a antecedencia minima.
// `available` e false quando ha bloqueio ou agendamento ativo sobreposto (considera a duracao).
//
// workingHours: [{ professionalId, weekday, startMinute, endMinute }]
// blocks / appointments: [{ professionalId, startsAt: Date, endsAt: Date }] (so os ativos)
export function computeSlots({
  date,
  professionalId,
  durationMinutes,
  workingHours,
  blocks,
  appointments,
  now,
}) {
  if (!isInsideWindow(date, now)) return [];

  const weekday = weekdayOf(date);
  const periods = workingHours
    .filter((row) => row.professionalId === professionalId && row.weekday === weekday)
    .sort((a, b) => a.startMinute - b.startMinute);
  const busy = [...blocks, ...appointments].filter((row) => row.professionalId === professionalId);
  const earliest = now.getTime() + MIN_LEAD_MS;

  const slots = [];
  for (const period of periods) {
    for (
      let minute = period.startMinute;
      minute + durationMinutes <= period.endMinute;
      minute += SLOT_STEP_MINUTES
    ) {
      const startsAt = clinicLocalToUtc(date, minute);
      if (startsAt.getTime() < earliest) continue;
      const endsAt = new Date(startsAt.getTime() + durationMinutes * MINUTE_MS);
      slots.push({
        professionalId,
        startsAt,
        endsAt,
        time: clinicTimeOf(startsAt),
        available: !busy.some((row) => overlaps(startsAt, endsAt, row.startsAt, row.endsAt)),
      });
    }
  }
  return slots;
}
