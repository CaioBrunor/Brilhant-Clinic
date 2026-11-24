import { CLINIC_TIME_ZONE } from "../../config/scheduling.policy.js";
import { addDays, clinicLocalToUtc } from "../../utils/clinicTime.js";
import { AppError } from "../../utils/errors.js";
import { bookingWindow, computeSlots } from "./availability.calculator.js";
import * as repository from "./availability.repository.js";

const notFound = () => new AppError(404, "NOT_FOUND", "Procedimento não encontrado.");

// Com serviceId: a duração dele (404 se não existir ou estiver inativo). Sem: a menor entre
// os procedimentos ativos.
async function resolveDuration(serviceId) {
  if (serviceId) {
    const service = await repository.findActiveService(serviceId);
    if (!service) throw notFound();
    return service.durationMinutes;
  }
  return repository.findShortestDuration();
}

// Dias do intervalo (cortado pela janela) com ao menos um horário livre e reservável.
export async function listDays({ from, to, serviceId, now }) {
  const durationMinutes = await resolveDuration(serviceId);
  const window = bookingWindow(now);
  const start = from < window.first ? window.first : from;
  const end = to > window.last ? window.last : to;

  const dates = [];
  for (let date = start; date <= end; date = addDays(date, 1)) dates.push(date);
  if (dates.length === 0) return { timeZone: CLINIC_TIME_ZONE, days: [] };
  if (!durationMinutes) {
    return {
      timeZone: CLINIC_TIME_ZONE,
      days: dates.map((date) => ({ date, available: false })),
    };
  }

  const professionals = await repository.findProfessionalIds(serviceId);
  const professionalIds = professionals.map((row) => row.id);
  const schedule = await repository.loadSchedule({
    professionalIds,
    from: clinicLocalToUtc(start, 0),
    to: clinicLocalToUtc(addDays(end, 1), 0),
  });

  const days = dates.map((date) => ({
    date,
    available: professionalIds.some((professionalId) =>
      computeSlots({ date, professionalId, durationMinutes, ...schedule, now }).some(
        (slot) => slot.available,
      ),
    ),
  }));
  return { timeZone: CLINIC_TIME_ZONE, days };
}

export async function listSlots({ date, serviceId, now }) {
  const durationMinutes = await resolveDuration(serviceId);

  const professionals = await repository.findProfessionalIds(serviceId);
  const professionalIds = professionals.map((row) => row.id);
  const schedule = await repository.loadSchedule({
    professionalIds,
    from: clinicLocalToUtc(date, 0),
    to: clinicLocalToUtc(addDays(date, 1), 0),
  });

  const slots = professionalIds
    .flatMap((professionalId) =>
      computeSlots({ date, professionalId, durationMinutes, ...schedule, now }),
    )
    .sort((a, b) => a.startsAt - b.startsAt)
    .map((slot) => ({
      startsAt: slot.startsAt.toISOString(),
      endsAt: slot.endsAt.toISOString(),
      time: slot.time,
      professionalId: slot.professionalId,
      available: slot.available,
    }));

  return { date, timeZone: CLINIC_TIME_ZONE, slots };
}
