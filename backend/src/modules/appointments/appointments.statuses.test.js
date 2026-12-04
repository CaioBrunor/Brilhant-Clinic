import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { makeApp, resetDb } from "../../../test/helpers.js";
import { DAYS, api, at, clock, insertAppointment, seedClinic, signIn } from "../../../test/scheduling.js";

// Fase 4: os estados novos (PENDING_APPROVAL, NO_SHOW, DECLINED) e as duas listas de estados no
// codigo (SLOT_HOLDING_STATUSES e PATIENT_ACTIVE_STATUSES) nao podem mudar o que o paciente ve nem
// as regras da fase 3.
describe("estados novos no site do paciente e na disponibilidade", () => {
  const app = makeApp({ now: clock });
  let clinic;
  let maria;
  let client;

  const direct = (startsAt, status) =>
    insertAppointment({
      patientId: maria.id,
      professionalId: clinic.professional.id,
      serviceId: clinic.short.id,
      startsAt,
      status,
    });
  const bodyFor = (time, date = DAYS.tuesday) => ({
    serviceId: clinic.short.id,
    professionalId: clinic.professional.id,
    startsAt: at(date, time).toISOString(),
  });

  beforeEach(async () => {
    await resetDb();
    clinic = await seedClinic();
    maria = await signIn(app);
    client = api(app, maria.cookie);
  });

  it("o paciente ve NO_SHOW e DECLINED no historico, sem poder cancelar", async () => {
    // Futuros de proposito: o estado, e nao a data, decide que e historico.
    const noShow = await direct(at(DAYS.nextMonday, "09:00"), "NO_SHOW");
    const declined = await direct(at(DAYS.nextMonday, "10:00"), "DECLINED");

    const history = await client.get("/api/appointments?scope=history");
    const upcoming = await client.get("/api/appointments?scope=upcoming");

    expect(history.status).toBe(200);
    const byId = Object.fromEntries(history.body.data.appointments.map((a) => [a.id, a]));
    expect(byId[noShow.id]).toMatchObject({ status: "NO_SHOW", canCancel: false });
    expect(byId[declined.id]).toMatchObject({ status: "DECLINED", canCancel: false });
    expect(upcoming.body.data.appointments).toEqual([]);
  });

  it("a resposta ao paciente nao tem valor, origem interna, dado de outra pessoa nem situacao de pagamento", async () => {
    await direct(at(DAYS.nextMonday, "09:00"), "COMPLETED");
    await direct(at(DAYS.nextMonday, "10:00"), "NO_SHOW");

    const res = await client.get("/api/appointments?scope=history");
    expect(JSON.stringify(res.body)).not.toMatch(/price|amount|cents|income|paid|pag|source|guest|createdBy/i);
  });

  it("o paciente nao cancela consulta DECLINED, NO_SHOW nem COMPLETED (409)", async () => {
    for (const status of ["DECLINED", "NO_SHOW", "COMPLETED"]) {
      const row = await direct(at(DAYS.nextMonday, "09:00"), status);
      const res = await client.post(`/api/appointments/${row.id}/cancel`);
      expect(res.status, status).toBe(409);
      expect(res.body.error.code).toBe("NOT_CANCELLABLE");
      await prisma.appointment.delete({ where: { id: row.id } });
    }
  });

  it("o limite de 2 em andamento conta so pedido e confirmado: os estados novos nao entram", async () => {
    await direct(at(DAYS.nextMonday, "09:00"), "NO_SHOW");
    await direct(at(DAYS.nextMonday, "10:00"), "DECLINED");
    await direct(at(DAYS.nextMonday, "11:00"), "COMPLETED");
    await direct(at(DAYS.nextMonday, "14:00"), "CANCELLED");

    expect((await client.post("/api/appointments", bodyFor("09:00", DAYS.tuesday))).status).toBe(201);
    expect((await client.post("/api/appointments", bodyFor("10:00", DAYS.tuesday))).status).toBe(201);
    const third = await client.post("/api/appointments", bodyFor("11:00", DAYS.tuesday));
    expect(third.status).toBe(409);
    expect(third.body.error.code).toBe("APPOINTMENT_LIMIT");
  });

  describe("disponibilidade: quem segura o horario", () => {
    const availableAt = async (time) =>
      (await client.get(`/api/availability?date=${DAYS.tuesday}&serviceId=${clinic.short.id}`)).body.data.slots.find(
        (slot) => slot.time === time,
      ).available;

    for (const status of ["REQUESTED", "PENDING_APPROVAL", "CONFIRMED"]) {
      it(`${status} segura o horario (indisponivel e a reserva recebe 409)`, async () => {
        await direct(at(DAYS.tuesday, "09:00"), status);
        expect(await availableAt("09:00")).toBe(false);
        const other = await signIn(app, "outro@example.com");
        const res = await api(app, other.cookie).post("/api/appointments", bodyFor("09:00"));
        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe("SLOT_UNAVAILABLE");
      });
    }

    for (const status of ["CANCELLED", "DECLINED", "NO_SHOW", "COMPLETED"]) {
      it(`${status} libera o horario`, async () => {
        await direct(at(DAYS.tuesday, "09:00"), status);
        expect(await availableAt("09:00")).toBe(true);
      });
    }

    it("os dias com horario livre continuam respeitando os estados que seguram", async () => {
      // Quarta-feira inteira ocupada por consultas que seguram o horario, uma de cada estado.
      const times = ["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "17:00", "18:00"];
      for (const [index, time] of times.entries()) {
        const status = ["REQUESTED", "PENDING_APPROVAL", "CONFIRMED"][index % 3];
        await insertAppointment({
          patientId: maria.id,
          professionalId: clinic.professional.id,
          serviceId: clinic.short.id,
          startsAt: at("2030-03-06", time),
          status,
        });
      }
      const days = await client.get(`/api/availability/days?from=2030-03-06&to=2030-03-06&serviceId=${clinic.short.id}`);
      expect(days.body.data.days).toEqual([{ date: "2030-03-06", available: false }]);
    });
  });
});
