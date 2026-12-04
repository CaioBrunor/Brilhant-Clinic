import { clinicDateOf, clinicTimeOf, weekdayOf } from "../../utils/clinicTime.js";
import { AppError } from "../../utils/errors.js";
import { toAppointmentView } from "../agenda/agenda.dto.js";
import * as agenda from "../agenda/agenda.repository.js";
import { recordAudit } from "../audit/audit.service.js";
import * as repository from "./settings.repository.js";
import { minutesOf } from "./settings.validator.js";

const MESSAGES = {
  serviceNotFound: "Procedimento não encontrado.",
  professionalNotFound: "Profissional não encontrada.",
};

const pad = (value) => String(value).padStart(2, "0");
const timeOf = (minutes) => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`; // 1440 -> "24:00"

const toPeriod = (row) => ({ weekday: row.weekday, start: timeOf(row.startMinute), end: timeOf(row.endMinute) });

// ---- Procedimentos ----

// priceCents nulo = "a confirmar com a clinica". O preco salvo aparece em GET /api/services (site).
export async function listServices() {
  return { services: await repository.listServices() };
}

// Duracao, preco e ativo. Mudar a duracao vale so para os pedidos NOVOS: as consultas gravadas
// mantem o endsAt (fase 3). A auditoria grava so os NOMES dos campos, nunca o valor.
export function updateService({ staff, id, patch, now }) {
  return agenda.runTransaction(async (tx) => {
    if (!(await repository.findService(tx, id))) {
      throw new AppError(404, "NOT_FOUND", MESSAGES.serviceNotFound);
    }
    const service = await repository.updateService(tx, id, { ...patch, updatedAt: now });
    await recordAudit(tx, {
      action: "settings.service_updated",
      actorStaffId: staff.id,
      entityId: id,
      details: { fields: Object.keys(patch) },
      now,
    });
    return { service };
  });
}

// ---- Horario de atendimento ----

export async function getWorkingHours({ professionalId }) {
  if (!(await repository.findProfessional(repository.defaultDb, professionalId))) {
    throw new AppError(404, "NOT_FOUND", MESSAGES.professionalNotFound);
  }
  const rows = await repository.listWorkingHours(repository.defaultDb, professionalId);
  return { periods: rows.map(toPeriod) };
}

// A consulta cabe em algum periodo do dia (no fuso da clinica)?
function fitsPeriods(appointment, periods) {
  const date = clinicDateOf(appointment.startsAt);
  const weekday = weekdayOf(date);
  const start = minutesOf(clinicTimeOf(appointment.startsAt));
  const end = start + Math.round((appointment.endsAt.getTime() - appointment.startsAt.getTime()) / 60000);
  return periods.some((period) => period.weekday === weekday && period.startMinute <= start && end <= period.endMinute);
}

// Troca a semana inteira, com a profissional travada. As consultas JA gravadas nao mudam; as futuras
// que deixam de caber no horario novo voltam na resposta (para a proprietaria falar com os pacientes).
export function putWorkingHours({ staff, input, now }) {
  const rows = input.periods.map((period) => ({
    weekday: period.weekday,
    startMinute: minutesOf(period.start),
    endMinute: minutesOf(period.end),
  }));

  return agenda.runTransaction(async (tx) => {
    if (!(await repository.lockProfessional(tx, input.professionalId))) {
      throw new AppError(404, "NOT_FOUND", MESSAGES.professionalNotFound);
    }
    await repository.replaceWorkingHours(tx, input.professionalId, rows);

    const future = await repository.findFutureHoldingAppointments(tx, {
      professionalId: input.professionalId,
      from: now,
    });
    const outside = future.filter((appointment) => !fitsPeriods(appointment, rows));

    await recordAudit(tx, {
      action: "settings.working_hours_updated",
      actorStaffId: staff.id,
      entityId: input.professionalId,
      details: { periodCount: rows.length },
      now,
    });

    const periods = [...rows]
      .sort((a, b) => a.weekday - b.weekday || a.startMinute - b.startMinute)
      .map(toPeriod);
    return {
      periods,
      appointmentsOutsideHours: outside.map((appointment) => toAppointmentView(appointment, staff, now)),
    };
  });
}
