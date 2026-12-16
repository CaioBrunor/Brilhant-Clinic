import { prisma } from "../src/database/prisma.js";
import { makeApp, resetDb } from "./helpers.js";
import { DAYS, NOW, at, seedClinic, signIn } from "./scheduling.js";
import { makeClock, seedStaff, signInStaff, staffApi } from "./staff.js";

export const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;
export { DAYS, NOW, at };

// Cenario comum da agenda do painel: clinica com a Brunna fictícia e dois procedimentos (60 e 120
// min), um relogio controlavel (segunda-feira 2030-03-04, 09:00 na clinica), uma proprietaria, uma
// pessoa da recepcao e um paciente com conta. Os dois da equipe ja entram (sessao valida).
export async function setupAgenda({ limits } = {}) {
  await resetDb();
  const clinic = await seedClinic();
  const clock = makeClock(NOW);
  const app = makeApp({ now: clock, limits });

  const owner = await seedStaff({ role: "OWNER", name: "Brunna Teste", email: "dona@example.com" });
  const reception = await seedStaff({ name: "Carla Recepcao", email: "recepcao@example.com" });
  const otherReception = await seedStaff({ name: "Dani Recepcao", email: "recepcao2@example.com" });
  const cookies = {
    owner: await signInStaff(app, owner, clock),
    reception: await signInStaff(app, reception, clock),
    otherReception: await signInStaff(app, otherReception, clock),
  };
  clock.set(NOW);

  const patient = await signIn(app, "paciente@example.com");
  await prisma.user.update({ where: { id: patient.id }, data: { name: "Maria Paciente" } });

  return {
    app,
    clock,
    clinic,
    patient,
    staff: { owner, reception, otherReception },
    cookies,
    asOwner: staffApi(app, cookies.owner),
    asReception: staffApi(app, cookies.reception),
    asOtherReception: staffApi(app, cookies.otherReception),
    anonymous: staffApi(app),
  };
}

// Consulta de paciente com conta, direto no banco.
export function insertAppointment(ctx, { startsAt, status = "REQUESTED", durationMinutes = 60, service, patientId, createdByStaffId = null, source = "SITE" }) {
  return prisma.appointment.create({
    data: {
      patientId: patientId ?? ctx.patient.id,
      professionalId: ctx.clinic.professional.id,
      serviceId: (service ?? ctx.clinic.short).id,
      startsAt,
      endsAt: new Date(startsAt.getTime() + durationMinutes * 60000),
      status,
      createdByStaffId,
      source,
    },
  });
}

// Consulta avulsa (paciente sem conta), como a registrada por fora.
export function insertGuest(ctx, { startsAt, status = "CONFIRMED", durationMinutes = 60, createdByStaffId = null, name = "Paciente Avulso", phone = "+5583988081231" }) {
  return prisma.appointment.create({
    data: {
      patientId: null,
      guestName: name,
      guestPhone: phone,
      source: "OFFSITE",
      professionalId: ctx.clinic.professional.id,
      serviceId: ctx.clinic.short.id,
      startsAt,
      endsAt: new Date(startsAt.getTime() + durationMinutes * 60000),
      status,
      createdByStaffId,
    },
  });
}

// Percorre as chaves de um corpo de resposta (recursivo) e devolve todas.
export function allKeys(value, found = new Set()) {
  if (Array.isArray(value)) value.forEach((item) => allKeys(item, found));
  else if (value && typeof value === "object") {
    for (const [key, inner] of Object.entries(value)) {
      found.add(key);
      allKeys(inner, found);
    }
  }
  return found;
}

// `suggestion` (valor sugerido da consulta, 17.4) e `fixedExpense` (gasto fixo, 17.3) tambem so existem em /finance.
export const MONEY_KEY = /price|amount|cents|revenue|expense|profit|income|roi|cac|suggest/i;

// Segura uma trava COMPARTILHADA (LOCK IN SHARE MODE) na linha da profissional, numa transacao aberta de
// fora. O INSERT de uma consulta (chave estrangeira) convive com ela; so quem pede a trava
// EXCLUSIVA (FOR UPDATE, o protocolo da reserva) fica esperando ate `release()`. Assim o teste
// prova que a trava existe, e nao que o INSERT esperou por acaso.
export async function holdProfessionalLock(professionalId) {
  let release;
  let ready;
  const released = new Promise((resolve) => {
    release = resolve;
  });
  const locked = new Promise((resolve) => {
    ready = resolve;
  });
  const transaction = prisma.$transaction(
    async (db) => {
      await db.$queryRaw`SELECT id FROM professionals WHERE id = ${professionalId} LOCK IN SHARE MODE`;
      ready();
      await released;
    },
    { timeout: 20000 },
  );
  await locked;
  return {
    release: async () => {
      release();
      await transaction;
    },
  };
}

// true se a promessa ainda nao terminou depois de `ms` (a requisicao esta esperando).
export const stillPending = (promise, ms = 600) =>
  Promise.race([promise.then(() => false), new Promise((resolve) => setTimeout(() => resolve(true), ms))]);

// Como holdProfessionalLock, para a linha de uma consulta (o "informar valor" a trava).
export async function holdAppointmentLock(appointmentId) {
  let release;
  let ready;
  const released = new Promise((resolve) => {
    release = resolve;
  });
  const locked = new Promise((resolve) => {
    ready = resolve;
  });
  const transaction = prisma.$transaction(
    async (db) => {
      await db.$queryRaw`SELECT id FROM appointments WHERE id = ${appointmentId} LOCK IN SHARE MODE`;
      ready();
      await released;
    },
    { timeout: 20000 },
  );
  await locked;
  return {
    release: async () => {
      release();
      await transaction;
    },
  };
}
