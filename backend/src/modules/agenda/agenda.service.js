import { CLINIC_TIME_ZONE } from "../../config/scheduling.policy.js";
import { addDays, clinicDateOf, clinicLocalToUtc } from "../../utils/clinicTime.js";
import { AppError } from "../../utils/errors.js";
import { validationError } from "../../utils/validate.js";
import { recordAudit } from "../audit/audit.service.js";
import { findBookingTarget } from "../appointments/appointments.repository.js";
import { OFFSITE_CONFLICT_STATUSES, evaluateTransition } from "../appointments/appointmentStatus.js";
import { loadSchedule } from "../availability/availability.repository.js";
import { consumeForAppointment, returnConsumptionOf } from "../stock/stock.consumption.js";
import { resolveFaceRegionSelection } from "../faceRegions/faceRegions.selection.js";
import { toAppointmentView, toProfessionalView, toServiceView } from "./agenda.dto.js";
import {
  MAX_PENDING_PER_RECEPTIONIST,
  MESSAGES,
  OFFSITE_FUTURE_DAYS,
  OFFSITE_PAST_DAYS,
  PENDING_PAGE_SIZE,
} from "./agenda.policy.js";
import * as repository from "./agenda.repository.js";
import { encodePendingCursor } from "./agenda.validator.js";
import { isVisible, visibleDates, visibleRange } from "./agenda.window.js";
import { offsiteRange, resolveOffsiteSlot } from "./offsite.rules.js";

const notFound = () => new AppError(404, "NOT_FOUND", MESSAGES.notFound);
const forbidden = (message) => new AppError(403, "FORBIDDEN", message);

// ---- Agenda ----

// `from` e `to` sao dias locais, inclusive (a semana vai de segunda a domingo).
export async function listAppointments({ staff, from, to, statuses, now }) {
  const dates = visibleDates(staff, now);
  if (dates && (from < dates.from || to > dates.to)) throw forbidden(MESSAGES.forbiddenWindow);

  const rows = await repository.findAppointments({
    from: clinicLocalToUtc(from, 0),
    to: clinicLocalToUtc(addDays(to, 1), 0),
    statuses,
  });
  return {
    timeZone: CLINIC_TIME_ZONE,
    appointments: rows.map((row) => toAppointmentView(row, staff, now)),
  };
}

// Consulta fora da janela da recepcao e 403 (a proprietaria ve tudo); inexistente e 404.
export async function getAppointment({ staff, id, now }) {
  const row = await repository.findAppointment(repository.defaultDb, id);
  if (!row) throw notFound();
  if (!isVisible(visibleRange(staff, now), row.startsAt)) throw forbidden(MESSAGES.forbiddenWindow);
  return toAppointmentView(row, staff, now);
}

const PENDING_GROUPS = [
  ["requested", "r"],
  ["pendingApproval", "p"],
  ["awaitingOutcome", "a"],
];

// Pedidos do site, aguardando aprovacao e consultas sem resultado: ate 100 por grupo, com UM
// cursor opaco (global) que guarda a posicao de cada grupo (null = o grupo acabou), sem repetir
// nem perder itens. Para a recepcao, so dentro da janela.
export async function listPending({ staff, cursor, now }) {
  const range = visibleRange(staff, now);

  const pages = await Promise.all(
    PENDING_GROUPS.map(async ([group, key]) => {
      if (cursor?.[key] === null) return { group, key, rows: [], next: null };
      const rows = await repository.findPendingGroup(group, {
        now,
        range,
        after: cursor?.[key] ?? null,
        take: PENDING_PAGE_SIZE + 1,
      });
      const page = rows.slice(0, PENDING_PAGE_SIZE);
      const last = page[page.length - 1];
      const next = rows.length > PENDING_PAGE_SIZE ? [last.startsAt.toISOString(), last.id] : null;
      return { group, key, rows: page, next };
    }),
  );

  const result = {};
  const next = {};
  for (const { group, key, rows, next: position } of pages) {
    result[group] = rows.map((row) => toAppointmentView(row, staff, now));
    next[key] = position;
  }
  const hasMore = Object.values(next).some((position) => position !== null);
  return { ...result, nextCursor: hasMore ? encodePendingCursor(next) : null };
}

// Tres numeros; o painel decide a soma por perfil. A rota nao renova a sessao.
export function countPending({ staff, now }) {
  return repository.countPendingGroups({ now, range: visibleRange(staff, now) });
}

export async function listServices() {
  return { services: (await repository.listServices()).map(toServiceView) };
}

export async function listProfessionals() {
  return { professionals: (await repository.listProfessionals()).map(toProfessionalView) };
}

// ---- Transicoes ----

const AUDIT_ACTION = {
  confirm: "appointment.confirmed",
  decline: "appointment.declined",
  approve: "appointment.approved",
  reject: "appointment.rejected",
  withdraw: "appointment.withdrawn",
  cancel: "appointment.cancelled",
  complete: "appointment.completed",
  noShow: "appointment.no_show",
  reopen: "appointment.reopened",
};

const TRANSITION_ERRORS = {
  INVALID_TRANSITION: MESSAGES.invalidTransition,
  OUTCOME_TOO_EARLY: MESSAGES.outcomeTooEarly,
};

// Aplica uma transicao (secao 4.2). A permissao da rota ja foi conferida; aqui: existencia,
// janela da recepcao, dono do registro (retirar), a maquina de estados e a gravacao. A mudanca de
// estado e uma atualizacao condicional (`WHERE status = <esperado>`), na MESMA transacao da linha
// de auditoria: duas pessoas (ou o paciente) agindo ao mesmo tempo, so uma vence, e a outra recebe
// 409 INVALID_TRANSITION. Repetir uma acao que ja deu certo tambem da 409.
//
// Estoque (18.3), na MESMA transacao: concluir (`complete`) desconta os usos do procedimento e a
// resposta traz `stockAlerts`; reabrir devolve exatamente o que foi descontado.
export async function transition({ staff, id, action, now }) {
  let stockAlerts;
  const updated = await repository.runTransaction(async (tx) => {
    const current = await repository.findAppointment(tx, id);
    if (!current) throw notFound();
    if (!isVisible(visibleRange(staff, now), current.startsAt)) throw forbidden(MESSAGES.forbiddenWindow);
    // Retirar vale so para o proprio registro (outra pessoa da recepcao: 403).
    if (action === "withdraw" && current.createdByStaffId !== staff.id) {
      throw forbidden(MESSAGES.forbiddenWithdraw);
    }

    const outcome = evaluateTransition(action, current, now);
    if (!outcome.ok) throw new AppError(409, outcome.code, TRANSITION_ERRORS[outcome.code]);

    const changed = await repository.updateStatus(tx, {
      id,
      from: outcome.from,
      data: {
        status: outcome.to,
        ...(outcome.cancelledBy ? { cancelledAt: now, cancelledBy: outcome.cancelledBy } : {}),
      },
    });
    if (changed === 0) throw new AppError(409, "INVALID_TRANSITION", TRANSITION_ERRORS.INVALID_TRANSITION);

    const details = { from: outcome.from, to: outcome.to };
    if (action === "reopen") {
      // O ganho ligado (se houver) some junto, na mesma transacao.
      details.incomeRemoved = await repository.deleteIncomeOf(tx, id);
      const { returned, clipped } = await returnConsumptionOf(tx, id);
      if (returned > 0) details.stockReturned = returned;
      if (clipped) details.stockClipped = true; // a devolucao bateu no teto de 99.999
    }
    if (action === "complete") {
      const consumed = await consumeForAppointment(tx, {
        appointmentId: id,
        serviceId: current.service.id,
        staffId: staff.id,
        now,
      });
      stockAlerts = consumed.stockAlerts;
      if (consumed.stockItems > 0) {
        details.stockItems = consumed.stockItems;
        details.stockShortfall = consumed.stockShortfall;
      }
    }
    await recordAudit(tx, {
      action: AUDIT_ACTION[action],
      actorStaffId: staff.id,
      entityId: id,
      details,
      now,
    });
    return repository.findAppointment(tx, id);
  });
  return {
    appointment: toAppointmentView(updated, staff, now),
    ...(stockAlerts === undefined ? {} : { stockAlerts }),
  };
}

// ---- Consulta registrada por fora ----

const SLOT_ERRORS = {
  OUTSIDE_HOURS: MESSAGES.slotOutsideHours,
  BLOCKED: MESSAGES.slotBlocked,
  OCCUPIED: MESSAGES.slotOccupied,
};

// Registra a consulta de um paciente sem conta (so nome e telefone). A recepcao nasce
// PENDING_APPROVAL (segura o horario ate a proprietaria analisar); a proprietaria, CONFIRMED.
// Mesmo protocolo de trava da reserva do site: transacao READ COMMITTED, profissional travada
// (FOR UPDATE), releitura de expediente, bloqueios e consultas, e so entao o INSERT.
export async function createOffsiteAppointment({ staff, input, now }) {
  const isOwner = staff.role === "OWNER";
  const isReception = staff.role === "RECEPTION";
  if (isReception && input.outsideHours !== undefined) {
    throw validationError("outsideHours", "Só a proprietária pode registrar fora do horário de atendimento.");
  }

  // Janela (D6): de 60 dias atras a 180 a frente. Sem a antecedencia minima do site.
  const today = clinicDateOf(now);
  if (input.date < addDays(today, -OFFSITE_PAST_DAYS) || input.date > addDays(today, OFFSITE_FUTURE_DAYS)) {
    throw validationError("date", "Data fora do período permitido.");
  }

  const target = await findBookingTarget({
    serviceId: input.serviceId,
    professionalId: input.professionalId,
  });
  if (!target) throw new AppError(404, "NOT_FOUND", MESSAGES.targetNotFound);

  const { durationMinutes } = target.service;
  const { startsAt, endsAt } = offsiteRange({ date: input.date, time: input.time, durationMinutes });
  const status = isOwner ? "CONFIRMED" : "PENDING_APPROVAL";

  const created = await repository.runTransaction(async (tx) => {
    if (!(await repository.lockProfessional(tx, input.professionalId))) return null;

    // Contado DEPOIS da trava da profissional: dois registros ao mesmo tempo nao passam do limite.
    if (isReception && (await repository.countPendingOf(tx, staff.id)) >= MAX_PENDING_PER_RECEPTIONIST) {
      throw new AppError(409, "PENDING_LIMIT", MESSAGES.pendingLimit);
    }

    const schedule = await loadSchedule(
      {
        professionalIds: [input.professionalId],
        from: startsAt,
        to: endsAt,
        statuses: OFFSITE_CONFLICT_STATUSES,
      },
      tx,
    );
    const verdict = resolveOffsiteSlot({
      date: input.date,
      time: input.time,
      durationMinutes,
      professionalId: input.professionalId,
      outsideHours: isOwner && input.outsideHours === true,
      ...schedule,
    });
    if (!verdict.ok) throw new AppError(409, "SLOT_UNAVAILABLE", SLOT_ERRORS[verdict.reason]);

    // Regioes do rosto (opcional): mesma conferencia e mesma copia de preco do pedido do site, com
    // o que esta ligado agora, depois das travas. Sem escolha = sem regioes.
    const selection = resolveFaceRegionSelection({
      enabled: await repository.findEnabledRegions(tx, input.serviceId),
      keys: input.faceRegions ?? [],
      requireChoice: false,
    });

    const row = await repository.createOffsiteAppointment(tx, {
      faceRegionRows: selection.rows,
      patientId: null,
      guestName: input.guestName,
      guestPhone: input.guestPhone,
      source: "OFFSITE",
      status,
      createdByStaffId: staff.id,
      professionalId: input.professionalId,
      serviceId: input.serviceId,
      startsAt: verdict.startsAt,
      endsAt: verdict.endsAt,
    });
    await recordAudit(tx, {
      action: "appointment.offsite_created",
      actorStaffId: staff.id,
      entityId: row.id,
      details: { to: status, source: "OFFSITE", outsideHours: isOwner && input.outsideHours === true },
      now,
    });
    return row;
  });

  // Profissional desativada entre a leitura e a trava.
  if (!created) throw new AppError(409, "SLOT_UNAVAILABLE", MESSAGES.slotOccupied);
  return toAppointmentView(created, staff, now);
}
