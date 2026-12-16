import { prisma } from "../../database/prisma.js";
import { loadSchedule } from "../availability/availability.repository.js";
import { appointmentRegionsSelect, findEnabledRegions } from "../faceRegions/faceRegions.repository.js";
import { PATIENT_ACTIVE_STATUSES } from "./appointmentStatus.js";

// Regioes: so os nomes (chave), numa consulta so por lista; o preco copiado nunca e lido aqui.
const appointmentSelect = {
  id: true,
  status: true,
  startsAt: true,
  endsAt: true,
  faceRegionsDeferred: true,
  service: { select: { id: true, name: true } },
  professional: { select: { id: true, name: true } },
  faceRegions: appointmentRegionsSelect,
};

// Procedimento e profissional ativos, e a profissional realmente faz o procedimento.
export async function findBookingTarget({ serviceId, professionalId }) {
  const link = await prisma.professionalService.findFirst({
    where: {
      serviceId,
      professionalId,
      service: { active: true },
      professional: { active: true },
    },
    select: {
      service: { select: { id: true, durationMinutes: true } },
      professional: { select: { id: true } },
    },
  });
  return link && { service: link.service, professional: link.professional };
}

// Transacao de reserva. Trava, nesta ordem fixa (evita deadlock entre pedidos concorrentes):
//   1. a linha do paciente: serializa os pedidos da mesma pessoa (limite de agendamentos);
//   2. a linha da profissional: serializa quem disputa a agenda dela.
// READ COMMITTED garante que as leituras seguintes ao lock enxerguem o que o pedido anterior
// ja confirmou (no REPEATABLE READ o retrato poderia ser mais antigo que o lock).
// Se a profissional deixou de existir/estar ativa, devolve null sem chamar `work`.
// `work` recebe as operacoes ligadas a esta transacao.
export function runBooking({ patientId, professionalId }, work) {
  return prisma.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id = ${patientId} FOR UPDATE`;
      const locked = await tx.$queryRaw`
        SELECT id FROM professionals WHERE id = ${professionalId} AND active = 1 FOR UPDATE`;
      if (locked.length === 0) return null;

      return work({
        loadSchedule: (range) => loadSchedule({ professionalIds: [professionalId], ...range }, tx),
        countActiveFuture: (now) =>
          tx.appointment.count({
            where: { patientId, status: { in: PATIENT_ACTIVE_STATUSES }, startsAt: { gte: now } },
          }),
        // Regioes ligadas agora, lidas DEPOIS das travas, na mesma transacao do INSERT.
        findEnabledRegions: (serviceId) => findEnabledRegions(tx, serviceId),
        create: ({ faceRegionRows, ...data }) =>
          tx.appointment.create({
            data: {
              patientId,
              professionalId,
              ...data,
              ...(faceRegionRows.length > 0 ? { faceRegions: { create: faceRegionRows } } : {}),
            },
            select: appointmentSelect,
          }),
      });
    },
    { isolationLevel: "ReadCommitted", maxWait: 5000, timeout: 10000 },
  );
}

// Filtra sempre pelo paciente: agendamento de outra pessoa e igual a inexistente (IDOR).
export function findOwned(id, patientId) {
  return prisma.appointment.findFirst({ where: { id, patientId }, select: appointmentSelect });
}

// Cancela so se ainda estiver ativo (protege contra cancelamento duplo e contra a clinica
// ter mudado o estado entre a leitura e a gravacao). Devolve quantas linhas mudaram.
export async function cancelActive({ id, patientId, now }) {
  const result = await prisma.appointment.updateMany({
    where: { id, patientId, status: { in: PATIENT_ACTIVE_STATUSES } },
    data: { status: "CANCELLED", cancelledAt: now, cancelledBy: "PATIENT" },
  });
  return result.count;
}

// Proximas: ativas e ainda por acontecer, da mais proxima para a mais distante.
export function listUpcoming({ patientId, now }) {
  return prisma.appointment.findMany({
    where: { patientId, status: { in: PATIENT_ACTIVE_STATUSES }, startsAt: { gte: now } },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    select: appointmentSelect,
  });
}

// Historico: tudo que nao e "proxima", da mais recente para a mais antiga. Paginacao por
// cursor (startsAt, id): estavel mesmo com linhas novas, e usa (patient_id, starts_at).
export function listHistory({ patientId, now, cursor, limit }) {
  const isHistory = {
    OR: [{ startsAt: { lt: now } }, { status: { notIn: PATIENT_ACTIVE_STATUSES } }],
  };
  const afterCursor = cursor
    ? {
        OR: [
          { startsAt: { lt: cursor.startsAt } },
          { startsAt: cursor.startsAt, id: { lt: cursor.id } },
        ],
      }
    : {};
  return prisma.appointment.findMany({
    where: { patientId, AND: [isHistory, afterCursor] },
    orderBy: [{ startsAt: "desc" }, { id: "desc" }],
    take: limit,
    select: appointmentSelect,
  });
}
