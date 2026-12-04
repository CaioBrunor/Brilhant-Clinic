import { prisma } from "../../database/prisma.js";
import { SLOT_HOLDING_STATUSES } from "../appointments/appointmentStatus.js";
import { appointmentSelect } from "../agenda/agenda.repository.js";

// Acesso ao banco das configuracoes. As funcoes cujo primeiro parametro e `db` rodam dentro da
// transacao de agenda.repository.runTransaction. Aqui (e em /finance) o dinheiro aparece: o preco
// do procedimento e a UNICA outra rota com valor.
export const defaultDb = prisma;

const serviceSelect = {
  id: true,
  name: true,
  category: true,
  durationMinutes: true,
  priceCents: true,
  active: true,
};

export function listServices() {
  return prisma.service.findMany({
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: serviceSelect,
  });
}

export const findService = (db, id) => db.service.findUnique({ where: { id }, select: serviceSelect });

export const updateService = (db, id, data) => db.service.update({ where: { id }, data, select: serviceSelect });

export const findProfessional = (db, id) => db.professional.findUnique({ where: { id }, select: { id: true } });

// Trava a profissional (a mesma trava da reserva): mudar o horario nao corre junto com uma reserva.
export async function lockProfessional(db, id) {
  const rows = await db.$queryRaw`SELECT id FROM professionals WHERE id = ${id} FOR UPDATE`;
  return rows.length > 0;
}

export function listWorkingHours(db, professionalId) {
  return db.workingHours.findMany({
    where: { professionalId },
    orderBy: [{ weekday: "asc" }, { startMinute: "asc" }],
    select: { weekday: true, startMinute: true, endMinute: true },
  });
}

// Troca a semana inteira. As consultas ja gravadas NAO mudam (guardam o proprio endsAt).
export async function replaceWorkingHours(db, professionalId, rows) {
  await db.workingHours.deleteMany({ where: { professionalId } });
  if (rows.length > 0) {
    await db.workingHours.createMany({
      data: rows.map((row) => ({
        professionalId,
        weekday: row.weekday,
        startMinute: row.startMinute,
        endMinute: row.endMinute,
      })),
    });
  }
}

// Consultas futuras que seguram o horario (pedido, aguardando aprovacao, confirmada).
export function findFutureHoldingAppointments(db, { professionalId, from }) {
  return db.appointment.findMany({
    where: { professionalId, status: { in: SLOT_HOLDING_STATUSES }, startsAt: { gte: from } },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    select: appointmentSelect,
  });
}
