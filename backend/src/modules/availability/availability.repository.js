import { prisma } from "../../database/prisma.js";
import { SLOT_HOLDING_STATUSES } from "../appointments/appointmentStatus.js";

export function findActiveService(serviceId) {
  return prisma.service.findFirst({
    where: { id: serviceId, active: true },
    select: { id: true, durationMinutes: true },
  });
}

// Menor duracao entre os procedimentos ativos (base de /availability/days sem serviceId).
export async function findShortestDuration() {
  const result = await prisma.service.aggregate({
    where: { active: true },
    _min: { durationMinutes: true },
  });
  return result._min.durationMinutes;
}

// Profissionais ativas que fazem o procedimento (ou todas, sem serviceId).
export function findProfessionalIds(serviceId) {
  return prisma.professional.findMany({
    where: {
      active: true,
      ...(serviceId ? { services: { some: { serviceId } } } : {}),
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true },
  });
}

// Tudo o que define a agenda das profissionais num intervalo [from, to) (instantes UTC):
// horario semanal, bloqueios e agendamentos que seguram o horario (`statuses`, por padrao os de
// SLOT_HOLDING_STATUSES) e tocam o intervalo. `db` permite usar o cliente de uma transacao.
// Consultas atendidas por (professional_id, starts_at).
export async function loadSchedule(
  { professionalIds, from, to, statuses = SLOT_HOLDING_STATUSES },
  db = prisma,
) {
  const overlap = {
    professionalId: { in: professionalIds },
    startsAt: { lt: to },
    endsAt: { gt: from },
  };
  const [workingHours, blocks, appointments] = await Promise.all([
    db.workingHours.findMany({
      where: { professionalId: { in: professionalIds } },
      select: { professionalId: true, weekday: true, startMinute: true, endMinute: true },
    }),
    db.scheduleBlock.findMany({
      where: overlap,
      select: { professionalId: true, startsAt: true, endsAt: true },
    }),
    db.appointment.findMany({
      where: { ...overlap, status: { in: statuses } },
      select: { professionalId: true, startsAt: true, endsAt: true },
    }),
  ]);
  return { workingHours, blocks, appointments };
}
