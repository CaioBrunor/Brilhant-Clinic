import { prisma } from "../../database/prisma.js";
import { appointmentRegionsSelect, findEnabledRegions } from "../faceRegions/faceRegions.repository.js";

// Acesso ao banco da agenda do painel. As funcoes cujo primeiro parametro e `db` rodam dentro da
// transacao de runTransaction (o service so repassa o cliente).

// So o que o painel mostra: nunca o e-mail do paciente e NUNCA a relacao com finance_entries
// (o dinheiro so existe nas rotas da proprietaria sob /finance). guestName/guestPhone/createdBy
// servem aos mapeadores; os ids servem a calculo de acoes. As regioes do rosto saem so pelo nome
// (chave): o preco copiado em appointment_face_regions NUNCA e lido aqui (17.4).
export const appointmentSelect = {
  id: true,
  status: true,
  source: true,
  startsAt: true,
  endsAt: true,
  createdAt: true,
  createdByStaffId: true,
  guestName: true,
  guestPhone: true,
  faceRegionsDeferred: true,
  faceRegions: appointmentRegionsSelect,
  service: { select: { id: true, name: true } },
  professional: { select: { id: true, name: true } },
  patient: { select: { name: true, phone: true } },
  createdByStaff: { select: { id: true, name: true } },
};

// Cliente fora de transacao (leituras simples).
export const defaultDb = prisma;

export function runTransaction(work) {
  return prisma.$transaction(work, { isolationLevel: "ReadCommitted", maxWait: 5000, timeout: 10000 });
}

// ---- Leitura ----

export function findAppointments({ from, to, statuses }) {
  return prisma.appointment.findMany({
    where: {
      startsAt: { gte: from, lt: to },
      ...(statuses ? { status: { in: statuses } } : {}),
    },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    select: appointmentSelect,
  });
}

export function findAppointment(db, id) {
  return db.appointment.findUnique({ where: { id }, select: appointmentSelect });
}

const afterPosition = (position) =>
  position
    ? [
        {
          OR: [
            { startsAt: { gt: new Date(position[0]) } },
            { startsAt: new Date(position[0]), id: { gt: position[1] } },
          ],
        },
      ]
    : [];

const inWindow = (range) => (range ? [{ startsAt: { gte: range.from, lt: range.to } }] : []);

// Os tres grupos de pendencias. `range` (so a recepcao): janela de datas.
const GROUPS = {
  requested: () => ({ status: "REQUESTED" }),
  pendingApproval: () => ({ status: "PENDING_APPROVAL" }),
  // Confirmada que ja terminou e ainda nao tem resultado.
  awaitingOutcome: (now) => ({ status: "CONFIRMED", endsAt: { lte: now } }),
};

export function findPendingGroup(group, { now, range, after, take }) {
  return prisma.appointment.findMany({
    where: { AND: [GROUPS[group](now), ...inWindow(range), ...afterPosition(after)] },
    orderBy: [{ startsAt: "asc" }, { id: "asc" }],
    take,
    select: appointmentSelect,
  });
}

export async function countPendingGroups({ now, range }) {
  const [requested, pendingApproval, awaitingOutcome] = await Promise.all(
    ["requested", "pendingApproval", "awaitingOutcome"].map((group) =>
      prisma.appointment.count({ where: { AND: [GROUPS[group](now), ...inWindow(range)] } }),
    ),
  );
  return { requested, pendingApproval, awaitingOutcome };
}

export function listServices() {
  return prisma.service.findMany({
    orderBy: [{ category: "asc" }, { sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      category: true,
      durationMinutes: true,
      active: true,
      // So as chaves ligadas, sem preco.
      faceRegions: appointmentRegionsSelect,
    },
  });
}

export function listProfessionals() {
  return prisma.professional.findMany({
    where: { active: true },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    select: { id: true, name: true },
  });
}

// ---- Transicoes ----

// Atualizacao condicional: so muda se o estado ainda for o esperado. Devolve quantas linhas
// mudaram (0 = outra pessoa, ou o paciente, mudou antes).
export async function updateStatus(db, { id, from, data }) {
  const result = await db.appointment.updateMany({ where: { id, status: from }, data });
  return result.count;
}

// Reabrir apaga o ganho ligado a consulta, na mesma transacao. Devolve se havia um.
export async function deleteIncomeOf(db, appointmentId) {
  const result = await db.financeEntry.deleteMany({ where: { appointmentId } });
  return result.count > 0;
}

// ---- Consulta por fora ----

// Trava a linha da profissional (a mesma trava da reserva do site): serializa quem disputa a
// agenda dela. false se ela deixou de existir ou de estar ativa.
export async function lockProfessional(db, professionalId) {
  const rows = await db.$queryRaw`
    SELECT id FROM professionals WHERE id = ${professionalId} AND active = 1 FOR UPDATE`;
  return rows.length > 0;
}

export function countPendingOf(db, staffId) {
  return db.appointment.count({ where: { createdByStaffId: staffId, status: "PENDING_APPROVAL" } });
}

// Regioes ligadas agora (com preco, para copiar), lidas na transacao do registro.
export { findEnabledRegions };

export function createOffsiteAppointment(db, { faceRegionRows, ...data }) {
  return db.appointment.create({
    data: { ...data, ...(faceRegionRows.length > 0 ? { faceRegions: { create: faceRegionRows } } : {}) },
    select: appointmentSelect,
  });
}
