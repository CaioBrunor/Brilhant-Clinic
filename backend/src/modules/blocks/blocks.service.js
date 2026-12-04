import { addDays, clinicLocalToUtc } from "../../utils/clinicTime.js";
import { AppError } from "../../utils/errors.js";
import { recordAudit } from "../audit/audit.service.js";
import { toAppointmentView } from "../agenda/agenda.dto.js";
import { MESSAGES } from "../agenda/agenda.policy.js";
import * as agenda from "../agenda/agenda.repository.js";
import { minutesOf } from "../agenda/agenda.validator.js";
import { isVisible, visibleRange } from "../agenda/agenda.window.js";
import { toBlockView, isAllDay } from "./blocks.dto.js";
import * as repository from "./blocks.repository.js";

// `from` e `to` sao dias locais, inclusive.
export async function listBlocks({ from, to }) {
  const rows = await repository.findBlocksInRange({
    from: clinicLocalToUtc(from, 0),
    to: clinicLocalToUtc(addDays(to, 1), 0),
  });
  return { blocks: rows.map(toBlockView) };
}

// Sem horas: dias inteiros de fromDate 00:00 ate o dia seguinte a toDate, 00:00. Com horas:
// o intervalo no mesmo dia.
function blockRange({ fromDate, toDate, startTime, endTime }) {
  if (startTime === undefined) {
    return { startsAt: clinicLocalToUtc(fromDate, 0), endsAt: clinicLocalToUtc(addDays(toDate, 1), 0) };
  }
  return {
    startsAt: clinicLocalToUtc(fromDate, minutesOf(startTime)),
    endsAt: clinicLocalToUtc(fromDate, minutesOf(endTime)),
  };
}

// Cria o bloqueio com a profissional travada (a mesma trava da reserva): ou a reserva concorrente
// ja enxerga o bloqueio, ou a consulta dela aparece em `conflicts`. Bloquear NAO cancela consultas:
// a resposta lista as que ja estavam no periodo (para a recepcao, so as da janela dela).
export async function createBlock({ staff, input, now }) {
  const { startsAt, endsAt } = blockRange(input);

  const { block, conflicts } = await agenda.runTransaction(async (tx) => {
    if (!(await agenda.lockProfessional(tx, input.professionalId))) {
      throw new AppError(404, "NOT_FOUND", MESSAGES.professionalNotFound);
    }
    const created = await repository.createBlock(tx, {
      professionalId: input.professionalId,
      startsAt,
      endsAt,
      reason: input.reason ? input.reason : null,
      createdByStaffId: staff.id,
      createdAt: now,
    });

    const range = visibleRange(staff, now);
    const holding = (
      await repository.findHoldingAppointments(tx, {
        professionalId: input.professionalId,
        from: startsAt,
        to: endsAt,
      })
    ).filter((row) => isVisible(range, row.startsAt));

    await recordAudit(tx, {
      action: "block.created",
      actorStaffId: staff.id,
      entityId: created.id,
      details: { allDay: isAllDay(created), conflicts: holding.length },
      now,
    });
    return { block: created, conflicts: holding };
  });

  return {
    block: toBlockView(block),
    conflicts: conflicts.map((row) => toAppointmentView(row, staff, now)),
  };
}

// A recepcao tambem apaga; quando o bloqueio era da proprietaria, a auditoria registra o perfil de
// quem o criou (blockCreatedByRole) e a tela de Auditoria mostra isso.
export async function deleteBlock({ staff, id, now }) {
  await agenda.runTransaction(async (tx) => {
    const current = await repository.findBlock(tx, id);
    if (!current || !(await repository.deleteBlock(tx, id))) {
      throw new AppError(404, "NOT_FOUND", MESSAGES.blockNotFound);
    }
    await recordAudit(tx, {
      action: "block.deleted",
      actorStaffId: staff.id,
      entityId: id,
      details: { allDay: isAllDay(current), blockCreatedByRole: current.createdByStaff?.role ?? null },
      now,
    });
  });
}
