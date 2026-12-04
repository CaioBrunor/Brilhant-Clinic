import { prisma } from "../../database/prisma.js";
import { SLOT_HOLDING_STATUSES } from "../appointments/appointmentStatus.js";
import { appointmentSelect } from "../agenda/agenda.repository.js";

// `db` e o cliente da transacao aberta por runTransaction (agenda.repository.js).
const blockSelect = {
  id: true,
  professionalId: true,
  startsAt: true,
  endsAt: true,
  reason: true,
  createdAt: true,
  // So o perfil de quem criou, para a auditoria ("a recepcao apagou um bloqueio da proprietaria").
  createdByStaff: { select: { role: true } },
};

// Bloqueios que tocam o intervalo [from, to).
export function findBlocksInRange({ from, to }) {
  return prisma.scheduleBlock.findMany({
    where: { startsAt: { lt: to }, endsAt: { gt: from } },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    select: blockSelect,
  });
}

export function createBlock(db, data) {
  return db.scheduleBlock.create({ data, select: blockSelect });
}

export function findBlock(db, id) {
  return db.scheduleBlock.findUnique({ where: { id }, select: blockSelect });
}

// Apaga so se ainda existir (dois pedidos ao mesmo tempo: um apaga, o outro recebe 404).
export async function deleteBlock(db, id) {
  const result = await db.scheduleBlock.deleteMany({ where: { id } });
  return result.count === 1;
}

// Consultas que seguram o horario dentro do bloqueio. Bloquear NAO cancela nada: a lista serve
// para o painel avisar "fale com os pacientes".
export function findHoldingAppointments(db, { professionalId, from, to }) {
  return db.appointment.findMany({
    where: {
      professionalId,
      status: { in: SLOT_HOLDING_STATUSES },
      startsAt: { lt: to },
      endsAt: { gt: from },
    },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    select: appointmentSelect,
  });
}
