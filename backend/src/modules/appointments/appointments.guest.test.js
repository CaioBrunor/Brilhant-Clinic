import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { makeApp, resetDb } from "../../../test/helpers.js";
import { DAYS, api, at, clock, seedClinic, signIn } from "../../../test/scheduling.js";

// Fase 4: appointments.patient_id aceita nulo (consulta registrada por fora, de paciente sem
// conta, com guest_name e guest_phone). O codigo da fase 3 precisa continuar funcionando.
describe("consulta avulsa (patient_id nulo) e o codigo da fase 3", () => {
  const app = makeApp({ now: clock });
  let clinic;
  let maria;
  let client;

  async function insertGuest(startsAt, status = "CONFIRMED") {
    return prisma.appointment.create({
      data: {
        patientId: null,
        guestName: "Paciente Avulso",
        guestPhone: "+5583988081231",
        source: "OFFSITE",
        professionalId: clinic.professional.id,
        serviceId: clinic.short.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 60 * 60 * 1000),
        status,
      },
    });
  }

  beforeEach(async () => {
    await resetDb();
    clinic = await seedClinic();
    maria = await signIn(app);
    client = api(app, maria.cookie);
  });

  it("nunca aparece na agenda de nenhum paciente (proximas e historico)", async () => {
    await insertGuest(at(DAYS.tuesday, "09:00"));
    await insertGuest(at(DAYS.tuesday, "10:00"), "COMPLETED");

    const upcoming = await client.get("/api/appointments?scope=upcoming");
    const history = await client.get("/api/appointments?scope=history");

    expect(upcoming.status).toBe(200);
    expect(upcoming.body.data.appointments).toEqual([]);
    expect(history.body.data.appointments).toEqual([]);
    expect(JSON.stringify([upcoming.body, history.body])).not.toMatch(/Avulso|guest|8808/);
  });

  it("o paciente nao cancela consulta avulsa: 404, como se nao existisse", async () => {
    const guest = await insertGuest(at(DAYS.nextMonday, "09:00"));
    const res = await client.post(`/api/appointments/${guest.id}/cancel`);

    expect(res.status).toBe(404);
    expect((await prisma.appointment.findUniqueOrThrow({ where: { id: guest.id } })).status).toBe("CONFIRMED");
  });

  it("a consulta avulsa confirmada ocupa o horario: o site nao a oferece e recusa a reserva", async () => {
    await insertGuest(at(DAYS.tuesday, "09:00"));

    const slots = await client.get(`/api/availability?date=${DAYS.tuesday}&serviceId=${clinic.short.id}`);
    const nine = slots.body.data.slots.find((slot) => slot.time === "09:00");
    expect(nine.available).toBe(false);

    const book = await client.post("/api/appointments", {
      serviceId: clinic.short.id,
      professionalId: clinic.professional.id,
      startsAt: at(DAYS.tuesday, "09:00").toISOString(),
    });
    expect(book.status).toBe(409);
  });

  it("nao conta no limite de agendamentos ativos do paciente", async () => {
    await insertGuest(at(DAYS.tuesday, "09:00"));
    await insertGuest(at(DAYS.tuesday, "10:00"));
    await insertGuest(at(DAYS.tuesday, "11:00"));

    const res = await client.post("/api/appointments", {
      serviceId: clinic.short.id,
      professionalId: clinic.professional.id,
      startsAt: at(DAYS.tuesday, "14:00").toISOString(),
    });
    expect(res.status).toBe(201);
  });

  it("a reserva do paciente continua gravando patient_id e source SITE", async () => {
    const res = await client.post("/api/appointments", {
      serviceId: clinic.short.id,
      professionalId: clinic.professional.id,
      startsAt: at(DAYS.tuesday, "09:00").toISOString(),
    });
    expect(res.status).toBe(201);

    const row = await prisma.appointment.findFirstOrThrow();
    expect(row).toMatchObject({ patientId: maria.id, source: "SITE", guestName: null, createdByStaffId: null });
    // A resposta ao paciente continua sem dado interno, de pagamento nem de outra pessoa.
    expect(JSON.stringify(res.body)).not.toMatch(/source|guest|createdBy|patient|price|amount|income/i);
  });
});
