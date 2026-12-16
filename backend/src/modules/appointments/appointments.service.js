import {
  CANCEL_DEADLINE_MS,
  HISTORY_PAGE_SIZE,
  MAX_ACTIVE_FUTURE_APPOINTMENTS,
} from "../../config/scheduling.policy.js";
import { addDays, clinicDateOf, clinicLocalToUtc } from "../../utils/clinicTime.js";
import { AppError } from "../../utils/errors.js";
import { computeSlots } from "../availability/availability.calculator.js";
import { toRegionViews } from "../faceRegions/faceRegions.catalog.js";
import { resolveFaceRegionSelection } from "../faceRegions/faceRegions.selection.js";
import { PATIENT_ACTIVE_STATUSES } from "./appointmentStatus.js";
import * as repository from "./appointments.repository.js";
import { encodeCursor } from "./appointments.validator.js";

const ACTIVE = new Set(PATIENT_ACTIVE_STATUSES);

const MESSAGES = {
  notFound: "Agendamento não encontrado.",
  targetNotFound: "Procedimento ou profissional não encontrado.",
  slotUnavailable: "Este horário não está mais disponível. Escolha outro.",
  limit: `Você já tem ${MAX_ACTIVE_FUTURE_APPOINTMENTS} agendamentos em andamento. Cancele um ou aguarde a data para agendar outro.`,
  notCancellable: "Este agendamento não pode mais ser cancelado.",
  windowClosed:
    "O prazo para cancelar pelo site já passou. Fale com a clínica pelo WhatsApp.",
};

// Formato publico do agendamento. canCancel: ativo e agora <= inicio - 24 h. As regioes do rosto
// saem so pelo nome; o preco copiado no pedido nunca chega ao paciente depois do pedido (17.4).
export function toAppointmentDto(row, now) {
  const cancelDeadline = new Date(row.startsAt.getTime() - CANCEL_DEADLINE_MS);
  return {
    id: row.id,
    status: row.status,
    startsAt: row.startsAt.toISOString(),
    endsAt: row.endsAt.toISOString(),
    service: row.service,
    professional: row.professional,
    faceRegions: toRegionViews(row.faceRegions),
    faceRegionsDeferred: row.faceRegionsDeferred,
    canCancel: ACTIVE.has(row.status) && now.getTime() <= cancelDeadline.getTime(),
    cancelDeadline: cancelDeadline.toISOString(),
  };
}

// Cria o pedido (estado REQUESTED). Tudo e conferido de novo dentro da transacao, com a
// profissional travada: o horario precisa ser exatamente um dos oferecidos pela disponibilidade
// (mesma funcao de calculo) e estar livre.
export async function createAppointment({
  patientId,
  serviceId,
  professionalId,
  startsAt,
  faceRegions,
  faceRegionsDeferred,
  displayedTotalCents,
  now,
}) {
  const target = await repository.findBookingTarget({ serviceId, professionalId });
  if (!target) throw new AppError(404, "NOT_FOUND", MESSAGES.targetNotFound);

  const { durationMinutes } = target.service;
  const date = clinicDateOf(startsAt);

  const created = await repository.runBooking({ patientId, professionalId }, async (tx) => {
    if ((await tx.countActiveFuture(now)) >= MAX_ACTIVE_FUTURE_APPOINTMENTS) {
      throw new AppError(409, "APPOINTMENT_LIMIT", MESSAGES.limit);
    }

    // Regioes do rosto: conferidas contra o que esta ligado AGORA e com o preco copiado aqui, depois
    // das travas (17.4). O cliente nunca manda preco.
    const selection = resolveFaceRegionSelection({
      enabled: await tx.findEnabledRegions(serviceId),
      keys: faceRegions,
      deferred: faceRegionsDeferred === true,
      displayedTotalCents,
      requireChoice: true,
    });

    const schedule = await tx.loadSchedule({
      from: clinicLocalToUtc(date, 0),
      to: clinicLocalToUtc(addDays(date, 1), 0),
    });
    const slot = computeSlots({ date, professionalId, durationMinutes, ...schedule, now }).find(
      (candidate) => candidate.startsAt.getTime() === startsAt.getTime(),
    );
    if (!slot?.available) throw new AppError(409, "SLOT_UNAVAILABLE", MESSAGES.slotUnavailable);

    return tx.create({
      serviceId,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      faceRegionsDeferred: selection.deferred,
      faceRegionRows: selection.rows,
    });
  });

  // Profissional desativada entre a leitura e o lock.
  if (!created) throw new AppError(409, "SLOT_UNAVAILABLE", MESSAGES.slotUnavailable);
  return toAppointmentDto(created, now);
}

export async function listAppointments({ patientId, scope, cursor, now }) {
  if (scope === "upcoming") {
    const rows = await repository.listUpcoming({ patientId, now });
    return { appointments: rows.map((row) => toAppointmentDto(row, now)), nextCursor: null };
  }

  const rows = await repository.listHistory({
    patientId,
    now,
    cursor,
    limit: HISTORY_PAGE_SIZE + 1,
  });
  const page = rows.slice(0, HISTORY_PAGE_SIZE);
  return {
    appointments: page.map((row) => toAppointmentDto(row, now)),
    nextCursor: rows.length > HISTORY_PAGE_SIZE ? encodeCursor(page[page.length - 1]) : null,
  };
}

// Cancelamento pelo dono, ate 24 h antes do inicio.
export async function cancelAppointment({ patientId, id, now }) {
  const current = await repository.findOwned(id, patientId);
  if (!current) throw new AppError(404, "NOT_FOUND", MESSAGES.notFound);

  if (!ACTIVE.has(current.status) || current.startsAt.getTime() <= now.getTime()) {
    throw new AppError(409, "NOT_CANCELLABLE", MESSAGES.notCancellable);
  }
  if (now.getTime() > current.startsAt.getTime() - CANCEL_DEADLINE_MS) {
    throw new AppError(409, "CANCEL_WINDOW_CLOSED", MESSAGES.windowClosed);
  }

  if ((await repository.cancelActive({ id, patientId, now })) === 0) {
    // Mudou de estado entre a leitura e a gravacao (outro cancelamento ou a clinica).
    throw new AppError(409, "NOT_CANCELLABLE", MESSAGES.notCancellable);
  }
  const updated = await repository.findOwned(id, patientId);
  return toAppointmentDto(updated, now);
}
