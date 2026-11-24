import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { makeApp, resetDb } from "../../../test/helpers.js";
import { DAYS, api, at, clock, insertAppointment, seedClinic, signIn } from "../../../test/scheduling.js";

const app = makeApp({ now: clock });

describe("disponibilidade", () => {
  let clinic;
  let client;
  let patientId;

  const slotsOf = async (date, serviceId = clinic.short.id) => {
    const res = await client.get(`/api/availability?date=${date}&serviceId=${serviceId}`);
    expect(res.status).toBe(200);
    return res.body.data;
  };
  const times = (data) => data.slots.map((slot) => slot.time);

  beforeEach(async () => {
    await resetDb();
    clinic = await seedClinic();
    const session = await signIn(app);
    client = api(app, session.cookie);
    patientId = session.id;
  });

  describe("GET /api/availability", () => {
    it("segunda a sexta: 09, 10, 11, 14, 15, 16, 17 e 18 h (almoco livre)", async () => {
      const data = await slotsOf(DAYS.tuesday);
      expect(times(data)).toEqual(["09:00", "10:00", "11:00", "14:00", "15:00", "16:00", "17:00", "18:00"]);
      expect(data.slots.every((slot) => slot.available)).toBe(true);
      expect(data.timeZone).toBe("America/Fortaleza");
      expect(data.date).toBe(DAYS.tuesday);
    });

    it("sabado: 09, 10, 11 e 12 h", async () => {
      expect(times(await slotsOf(DAYS.saturday))).toEqual(["09:00", "10:00", "11:00", "12:00"]);
    });

    it("domingo fechado: sem horarios", async () => {
      expect((await slotsOf(DAYS.sunday)).slots).toEqual([]);
    });

    it("09:00 da clinica e 12:00Z, com a duracao do procedimento", async () => {
      const [first] = (await slotsOf(DAYS.tuesday)).slots;
      expect(first).toMatchObject({
        startsAt: "2030-03-05T12:00:00.000Z",
        endsAt: "2030-03-05T13:00:00.000Z",
        professionalId: clinic.professional.id,
      });
    });

    it("procedimento de 120 min nao cruza o almoco nem o fim do expediente", async () => {
      const data = await slotsOf(DAYS.tuesday, clinic.long.id);
      expect(times(data)).toEqual(["09:00", "10:00", "14:00", "15:00", "16:00", "17:00"]);
      expect((await slotsOf(DAYS.saturday, clinic.long.id)).slots.map((s) => s.time)).toEqual([
        "09:00",
        "10:00",
        "11:00",
      ]);
    });

    it("bloqueio torna os horarios cobertos available:false", async () => {
      await prisma.scheduleBlock.create({
        data: {
          professionalId: clinic.professional.id,
          startsAt: at(DAYS.tuesday, "10:00"),
          endsAt: at(DAYS.tuesday, "12:00"),
          reason: "reuniao interna",
        },
      });
      const data = await slotsOf(DAYS.tuesday);
      const state = Object.fromEntries(data.slots.map((s) => [s.time, s.available]));
      expect(state["09:00"]).toBe(true);
      expect(state["10:00"]).toBe(false);
      expect(state["11:00"]).toBe(false);
      expect(state["14:00"]).toBe(true);
      expect(JSON.stringify(data)).not.toContain("reuniao");
    });

    it("horario ocupado aparece available:false; o vizinho continua livre", async () => {
      await insertAppointment({
        patientId,
        professionalId: clinic.professional.id,
        serviceId: clinic.short.id,
        startsAt: at(DAYS.tuesday, "09:00"),
      });
      const data = await slotsOf(DAYS.tuesday);
      expect(data.slots[0]).toMatchObject({ time: "09:00", available: false });
      expect(data.slots[1]).toMatchObject({ time: "10:00", available: true });
    });

    it("considera a duracao do agendamento existente (120 min ocupa dois horarios)", async () => {
      await insertAppointment({
        patientId,
        professionalId: clinic.professional.id,
        serviceId: clinic.long.id,
        startsAt: at(DAYS.tuesday, "14:00"),
        durationMinutes: 120,
      });
      const state = Object.fromEntries(
        (await slotsOf(DAYS.tuesday)).slots.map((s) => [s.time, s.available]),
      );
      expect(state["14:00"]).toBe(false);
      expect(state["15:00"]).toBe(false);
      expect(state["16:00"]).toBe(true);
    });

    it("agendamento cancelado ou realizado nao ocupa o horario", async () => {
      for (const [status, time] of [["CANCELLED", "09:00"], ["COMPLETED", "10:00"]]) {
        await insertAppointment({
          patientId,
          professionalId: clinic.professional.id,
          serviceId: clinic.short.id,
          startsAt: at(DAYS.tuesday, time),
          status,
        });
      }
      const data = await slotsOf(DAYS.tuesday);
      expect(data.slots.slice(0, 2).map((s) => s.available)).toEqual([true, true]);
    });

    it("omite horarios passados e os que ferem a antecedencia de 2 h", async () => {
      // Agora = 09:00 de segunda. Antecedencia: o primeiro horario e as 11:00.
      expect(times(await slotsOf(DAYS.monday))).toEqual(["11:00", "14:00", "15:00", "16:00", "17:00", "18:00"]);
    });

    it("dia passado e dia alem da janela de 60 dias: sem horarios", async () => {
      expect((await slotsOf("2030-03-01")).slots).toEqual([]);
      // Janela: hoje + 60 dias = 2030-05-03 (sexta); 2030-05-06 (segunda) esta fora.
      expect(times(await slotsOf("2030-05-03")).length).toBeGreaterThan(0);
      expect((await slotsOf("2030-05-06")).slots).toEqual([]);
    });

    it("422 para data invalida, serviceId ausente ou invalido", async () => {
      for (const query of [
        `date=2030-02-30&serviceId=${clinic.short.id}`,
        `date=2030-03-05`,
        `date=2030-03-05&serviceId=abc`,
        `serviceId=${clinic.short.id}`,
      ]) {
        const res = await client.get(`/api/availability?${query}`);
        expect(res.status).toBe(422);
        expect(res.body.error.code).toBe("VALIDATION_ERROR");
      }
    });

    it("404 para procedimento inexistente ou inativo", async () => {
      await prisma.service.update({ where: { id: clinic.long.id }, data: { active: false } });
      for (const id of [clinic.long.id, "7b0f3c0e-5b7a-4a3e-9d1a-0c2f1f6f1a11"]) {
        const res = await client.get(`/api/availability?date=${DAYS.tuesday}&serviceId=${id}`);
        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe("NOT_FOUND");
      }
    });
  });

  describe("GET /api/availability/days", () => {
    const daysOf = async (from, to, serviceId = clinic.short.id) => {
      const res = await client.get(`/api/availability/days?from=${from}&to=${to}&serviceId=${serviceId}`);
      expect(res.status).toBe(200);
      return res.body.data;
    };

    it("marca domingo como indisponivel e os demais dias como disponiveis", async () => {
      const data = await daysOf("2030-03-05", "2030-03-11");
      expect(data.timeZone).toBe("America/Fortaleza");
      expect(data.days).toEqual([
        { date: "2030-03-05", available: true },
        { date: "2030-03-06", available: true },
        { date: "2030-03-07", available: true },
        { date: "2030-03-08", available: true },
        { date: "2030-03-09", available: true },
        { date: "2030-03-10", available: false },
        { date: "2030-03-11", available: true },
      ]);
    });

    it("dia totalmente bloqueado ou totalmente ocupado fica indisponivel", async () => {
      await prisma.scheduleBlock.create({
        data: {
          professionalId: clinic.professional.id,
          startsAt: at("2030-03-05", "00:00"),
          endsAt: at("2030-03-06", "00:00"),
        },
      });
      // Sabado inteiro ocupado (4 horarios de 60 min).
      for (const time of ["09:00", "10:00", "11:00", "12:00"]) {
        await insertAppointment({
          patientId,
          professionalId: clinic.professional.id,
          serviceId: clinic.short.id,
          startsAt: at(DAYS.saturday, time),
        });
      }
      const byDate = Object.fromEntries(
        (await daysOf("2030-03-05", "2030-03-09")).days.map((d) => [d.date, d.available]),
      );
      expect(byDate["2030-03-05"]).toBe(false);
      expect(byDate["2030-03-06"]).toBe(true);
      expect(byDate["2030-03-09"]).toBe(false);
    });

    it("hoje sem horario reservavel (depois do expediente + antecedencia) fica indisponivel", async () => {
      const later = makeApp({ now: () => at(DAYS.monday, "17:30") });
      const other = await signIn(later, "outra@example.com");
      const res = await api(later, other.cookie).get(
        `/api/availability/days?from=${DAYS.monday}&to=${DAYS.tuesday}&serviceId=${clinic.short.id}`,
      );
      expect(res.body.data.days).toEqual([
        { date: DAYS.monday, available: false },
        { date: DAYS.tuesday, available: true },
      ]);
    });

    it("corta o intervalo pela janela de agendamento", async () => {
      const data = await daysOf("2030-03-01", "2030-03-05");
      expect(data.days.map((d) => d.date)).toEqual(["2030-03-04", "2030-03-05"]);

      const far = await daysOf("2030-05-02", "2030-05-10");
      expect(far.days.map((d) => d.date)).toEqual(["2030-05-02", "2030-05-03"]);

      expect((await daysOf("2030-06-01", "2030-06-05")).days).toEqual([]);
    });

    it("sem serviceId usa o procedimento mais curto", async () => {
      const res = await client.get(`/api/availability/days?from=${DAYS.tuesday}&to=${DAYS.tuesday}`);
      expect(res.status).toBe(200);
      expect(res.body.data.days).toEqual([{ date: DAYS.tuesday, available: true }]);
    });

    it("aceita 62 dias e rejeita 63, ordem invertida e datas invalidas", async () => {
      expect((await client.get("/api/availability/days?from=2030-03-04&to=2030-05-04")).status).toBe(200);
      for (const query of [
        "from=2030-03-04&to=2030-05-05",
        "from=2030-03-10&to=2030-03-04",
        "from=2030-13-01&to=2030-13-02",
        "from=2030-03-04",
      ]) {
        const res = await client.get(`/api/availability/days?${query}`);
        expect(res.status).toBe(422);
      }
    });
  });

});
