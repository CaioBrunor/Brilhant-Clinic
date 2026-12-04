import { prisma } from "../../database/prisma.js";

// Consulta realizada mais recente do paciente, dentro do prazo e ainda sem nota.
export function findLatestUnrated({ patientId, since }) {
  return prisma.appointment.findFirst({
    where: { patientId, status: "COMPLETED", startsAt: { gte: since }, rating: null },
    orderBy: [{ startsAt: "desc" }, { id: "desc" }],
    select: { id: true, startsAt: true, service: { select: { name: true } } },
  });
}

// Filtra SEMPRE pelo paciente da sessao: a consulta de outra pessoa (ou avulsa) e igual a
// inexistente (IDOR).
export function findOwnedAppointment({ id, patientId }) {
  return prisma.appointment.findFirst({
    where: { id, patientId },
    select: { id: true, status: true, startsAt: true, rating: { select: { appointmentId: true } } },
  });
}

// A chave primaria (appointment_id) garante uma nota por consulta, mesmo com dois envios ao mesmo
// tempo: o segundo estoura P2002.
export function createRating({ appointmentId, score, createdAt }) {
  return prisma.appointmentRating.create({
    data: { appointmentId, score, createdAt },
    select: { score: true, createdAt: true },
  });
}
