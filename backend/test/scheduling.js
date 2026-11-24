import request from "supertest";
import { prisma } from "../src/database/prisma.js";
import { ORIGIN, cookieFrom, loginUser, registerUser } from "./helpers.js";

// Relogio fixo dos testes de agenda: segunda-feira 2030-03-04, 09:00 na clinica (12:00Z).
// Janela de agendamento: 2030-03-04 a 2030-05-03. Antecedencia minima: 2 h.
export const NOW = new Date("2030-03-04T12:00:00Z");
export const clock = () => NOW;

export const DAYS = {
  monday: "2030-03-04",
  tuesday: "2030-03-05",
  saturday: "2030-03-09",
  sunday: "2030-03-10",
  nextMonday: "2030-03-11",
};

const hours = (h) => h * 60;

// Profissional, dois procedimentos e o horario de atendimento do contrato.
// `short` dura 60 min; `long` dura 120 min (para testar a duracao no calculo de conflito).
export async function seedClinic() {
  const professional = await prisma.professional.create({ data: { name: "Profissional Teste" } });
  const short = await prisma.service.create({
    data: { slug: "curto", name: "Procedimento curto", category: "DENTISTRY", sortOrder: 1 },
  });
  const long = await prisma.service.create({
    data: {
      slug: "longo",
      name: "Procedimento longo",
      category: "FACIAL_HARMONIZATION",
      durationMinutes: 120,
      sortOrder: 2,
    },
  });
  await prisma.professionalService.createMany({
    data: [short, long].map((service) => ({
      professionalId: professional.id,
      serviceId: service.id,
    })),
  });

  const rows = [
    ...[1, 2, 3, 4, 5].flatMap((weekday) => [
      [weekday, hours(9), hours(12)],
      [weekday, hours(14), hours(19)],
    ]),
    [6, hours(9), hours(13)],
  ];
  await prisma.workingHours.createMany({
    data: rows.map(([weekday, startMinute, endMinute]) => ({
      professionalId: professional.id,
      weekday,
      startMinute,
      endMinute,
    })),
  });

  return { professional, short, long };
}

// Cria e autentica um paciente; devolve o cookie e o id.
export async function signIn(app, email = "maria@example.com") {
  await registerUser(app, { email });
  const res = await loginUser(app, { email });
  return { cookie: cookieFrom(res), id: res.body.data.user.id };
}

export function api(app, cookie) {
  const withAuth = (req) => (cookie ? req.set("Cookie", cookie) : req);
  return {
    get: (path) => withAuth(request(app).get(path)),
    post: (path, body) => {
      const req = withAuth(request(app).post(path).set("Origin", ORIGIN));
      return body === undefined ? req : req.send(body);
    },
    patch: (path, body) => withAuth(request(app).patch(path).set("Origin", ORIGIN)).send(body),
  };
}

// Instante UTC de "HH:MM" locais (Fortaleza, UTC-3) numa data; so para montar dados de teste.
export function at(date, time) {
  return new Date(`${date}T${time}:00-03:00`);
}

export async function insertAppointment({ patientId, professionalId, serviceId, startsAt, durationMinutes = 60, status = "REQUESTED" }) {
  return prisma.appointment.create({
    data: {
      patientId,
      professionalId,
      serviceId,
      startsAt,
      endsAt: new Date(startsAt.getTime() + durationMinutes * 60000),
      status,
    },
  });
}
