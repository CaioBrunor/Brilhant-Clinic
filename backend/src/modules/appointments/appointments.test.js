import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { makeApp, resetDb } from "../../../test/helpers.js";
import {
  DAYS,
  NOW,
  api,
  at,
  clock,
  insertAppointment,
  seedClinic,
  signIn,
} from "../../../test/scheduling.js";

const app = makeApp({ now: clock });
const HOUR = 60 * 60 * 1000;

describe("agendamentos", () => {
  let clinic;
  let maria;
  let joao;
  let client;
  let joaoClient;

  const body = (time, date = DAYS.tuesday, overrides = {}) => ({
    serviceId: clinic.short.id,
    professionalId: clinic.professional.id,
    startsAt: at(date, time).toISOString(),
    ...overrides,
  });
  const direct = (patient, startsAt, overrides = {}) =>
    insertAppointment({
      patientId: patient.id,
      professionalId: clinic.professional.id,
      serviceId: clinic.short.id,
      startsAt,
      ...overrides,
    });

  beforeEach(async () => {
    await resetDb();
    clinic = await seedClinic();
    maria = await signIn(app);
    joao = await signIn(app, "joao@example.com");
    client = api(app, maria.cookie);
    joaoClient = api(app, joao.cookie);
  });

  describe("POST /api/appointments", () => {
    it("cria o pedido como REQUESTED, com o formato do contrato", async () => {
      const res = await client.post("/api/appointments", body("09:00"));

      expect(res.status).toBe(201);
      const { appointment } = res.body.data;
      expect(appointment).toEqual({
        id: expect.any(String),
        status: "REQUESTED",
        startsAt: "2030-03-05T12:00:00.000Z",
        endsAt: "2030-03-05T13:00:00.000Z",
        service: { id: clinic.short.id, name: "Procedimento curto" },
        professional: { id: clinic.professional.id, name: "Profissional Teste" },
        faceRegions: [],
        faceRegionsDeferred: false,
        canCancel: true,
        cancelDeadline: "2030-03-04T12:00:00.000Z",
      });
      const saved = await prisma.appointment.findUniqueOrThrow({ where: { id: appointment.id } });
      expect(saved.patientId).toBe(maria.id);
    });

    it("grava endsAt pela duracao do procedimento", async () => {
      const res = await client.post(
        "/api/appointments",
        body("14:00", DAYS.tuesday, { serviceId: clinic.long.id }),
      );
      expect(res.status).toBe(201);
      expect(res.body.data.appointment.endsAt).toBe("2030-03-05T19:00:00.000Z");
    });

    it("409 SLOT_UNAVAILABLE quando o horario ja esta ocupado", async () => {
      expect((await client.post("/api/appointments", body("10:00"))).status).toBe(201);

      const res = await joaoClient.post("/api/appointments", body("10:00"));
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("SLOT_UNAVAILABLE");
    });

    it("409 quando o novo horario sobrepoe um agendamento mais longo", async () => {
      await direct(joao, at(DAYS.tuesday, "14:00"), {
        serviceId: clinic.long.id,
        durationMinutes: 120,
      });
      const res = await client.post("/api/appointments", body("15:00"));
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("SLOT_UNAVAILABLE");
      expect((await client.post("/api/appointments", body("16:00"))).status).toBe(201);
    });

    it("quem cancelou libera o horario para outra pessoa", async () => {
      const first = await client.post("/api/appointments", body("10:00"));
      await client.post(`/api/appointments/${first.body.data.appointment.id}/cancel`);
      expect((await joaoClient.post("/api/appointments", body("10:00"))).status).toBe(201);
    });

    it("409 SLOT_UNAVAILABLE para horario bloqueado", async () => {
      await prisma.scheduleBlock.create({
        data: {
          professionalId: clinic.professional.id,
          startsAt: at(DAYS.tuesday, "09:00"),
          endsAt: at(DAYS.tuesday, "10:00"),
        },
      });
      const res = await client.post("/api/appointments", body("09:00"));
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("SLOT_UNAVAILABLE");
    });

    it("409 SLOT_UNAVAILABLE fora do expediente (almoco, noite, domingo, fora da grade)", async () => {
      for (const [time, date] of [
        ["12:00", DAYS.tuesday], // almoco
        ["13:00", DAYS.tuesday], // almoco
        ["19:00", DAYS.tuesday], // depois do expediente
        ["08:00", DAYS.tuesday], // antes do expediente
        ["13:00", DAYS.saturday], // sabado fecha as 13h
        ["10:00", DAYS.sunday], // domingo fechado
        ["09:30", DAYS.tuesday], // fora do passo de 60 min
      ]) {
        const res = await client.post("/api/appointments", body(time, date));
        expect([res.status, res.body.error?.code], `${date} ${time}`).toEqual([409, "SLOT_UNAVAILABLE"]);
      }
      expect(await prisma.appointment.count()).toBe(0);
    });

    it("409 SLOT_UNAVAILABLE: procedimento de 120 min nao pode terminar depois do periodo", async () => {
      const res = await client.post(
        "/api/appointments",
        body("11:00", DAYS.tuesday, { serviceId: clinic.long.id }),
      );
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("SLOT_UNAVAILABLE");
    });

    it("409 SLOT_UNAVAILABLE: antecedencia minima, horario passado e fora da janela", async () => {
      for (const [time, date] of [
        ["10:00", DAYS.monday], // 1 h depois de agora (09:00)
        ["09:00", DAYS.monday], // agora
        ["09:00", "2030-03-01"], // passado
        ["09:00", "2030-05-06"], // alem de 60 dias
      ]) {
        const res = await client.post("/api/appointments", body(time, date));
        expect([res.status, res.body.error?.code], `${date} ${time}`).toEqual([409, "SLOT_UNAVAILABLE"]);
      }
    });

    it("aceita exatamente a antecedencia de 2 h", async () => {
      const res = await client.post("/api/appointments", body("11:00", DAYS.monday));
      expect(res.status).toBe(201);
    });

    it("dois pedidos simultaneos para o mesmo horario: um 201 e um 409", async () => {
      const [a, b] = await Promise.all([
        client.post("/api/appointments", body("15:00")),
        joaoClient.post("/api/appointments", body("15:00")),
      ]);

      expect([a.status, b.status].sort()).toEqual([201, 409]);
      const loser = a.status === 409 ? a : b;
      expect(loser.body.error.code).toBe("SLOT_UNAVAILABLE");
      expect(await prisma.appointment.count()).toBe(1);
    });

    it("pedidos simultaneos de horarios sobrepostos (60 e 120 min) nao geram conflito", async () => {
      const results = await Promise.all([
        client.post("/api/appointments", body("14:00")),
        joaoClient.post("/api/appointments", body("14:00", DAYS.tuesday, { serviceId: clinic.long.id })),
        client.post("/api/appointments", body("15:00", DAYS.tuesday, { serviceId: clinic.long.id })),
      ]);
      // Os pedidos se sobrepoem; quantos passam depende da ordem, mas o que nunca pode
      // acontecer e haver dois ativos sobrepostos.
      const rows = await prisma.appointment.findMany({ orderBy: { startsAt: "asc" } });
      for (let i = 1; i < rows.length; i += 1) {
        expect(rows[i].startsAt.getTime()).toBeGreaterThanOrEqual(rows[i - 1].endsAt.getTime());
      }
      expect(results.filter((res) => res.status === 201).length).toBe(rows.length);
    });

    it("limite de 2 agendamentos ativos futuros por paciente: o terceiro e 409 APPOINTMENT_LIMIT", async () => {
      expect((await client.post("/api/appointments", body("09:00"))).status).toBe(201);
      expect((await client.post("/api/appointments", body("10:00"))).status).toBe(201);

      const res = await client.post("/api/appointments", body("11:00"));
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("APPOINTMENT_LIMIT");
      // Outra pessoa nao e afetada.
      expect((await joaoClient.post("/api/appointments", body("11:00"))).status).toBe(201);
    });

    it("cancelar um libera vaga no limite; passados e cancelados nao contam", async () => {
      await direct(maria, at("2030-03-01", "09:00")); // passado
      await direct(maria, at("2030-03-08", "09:00"), { status: "CANCELLED" });
      const first = await client.post("/api/appointments", body("09:00"));
      expect((await client.post("/api/appointments", body("10:00"))).status).toBe(201);
      expect((await client.post("/api/appointments", body("11:00"))).status).toBe(409);

      await client.post(`/api/appointments/${first.body.data.appointment.id}/cancel`);
      expect((await client.post("/api/appointments", body("11:00"))).status).toBe(201);
    });

    it("limite: pedidos simultaneos do mesmo paciente em horarios diferentes nao passam de 2", async () => {
      const results = await Promise.all(
        ["09:00", "10:00", "11:00", "14:00"].map((time) =>
          client.post("/api/appointments", body(time)),
        ),
      );
      expect(results.filter((res) => res.status === 201)).toHaveLength(2);
      expect(await prisma.appointment.count({ where: { patientId: maria.id } })).toBe(2);
    });

    it("422 para corpo invalido, campos extras e ids malformados", async () => {
      const valid = body("09:00");
      for (const payload of [
        {},
        { ...valid, serviceId: "abc" },
        { ...valid, professionalId: undefined },
        { ...valid, startsAt: "amanha" },
        { ...valid, startsAt: "2030-03-05" },
        { ...valid, patientId: maria.id },
        { ...valid, notes: "dor" },
      ]) {
        const res = await client.post("/api/appointments", payload);
        expect(res.status, JSON.stringify(payload)).toBe(422);
        expect(res.body.error.code).toBe("VALIDATION_ERROR");
      }
    });

    it("404 para procedimento/profissional inexistente ou que nao se ligam", async () => {
      const other = await prisma.professional.create({ data: { name: "Outra" } });
      const unknown = "7b0f3c0e-5b7a-4a3e-9d1a-0c2f1f6f1a11";
      for (const overrides of [
        { serviceId: unknown },
        { professionalId: unknown },
        { professionalId: other.id }, // existe, mas nao faz o procedimento
      ]) {
        const res = await client.post("/api/appointments", body("09:00", DAYS.tuesday, overrides));
        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe("NOT_FOUND");
      }
    });

    it("limitador proprio: o 3o pedido com limite 2 recebe 429", async () => {
      const limited = makeApp({ now: clock, limits: { booking: { limit: 2 } } });
      const session = await signIn(limited, "limite@example.com");
      const limitedClient = api(limited, session.cookie);

      expect((await limitedClient.post("/api/appointments", body("09:00"))).status).toBe(201);
      expect((await limitedClient.post("/api/appointments", body("10:00"))).status).toBe(201);
      const res = await limitedClient.post("/api/appointments", body("11:00"));
      expect(res.status).toBe(429);
      expect(res.headers["retry-after"]).toBeDefined();
    });

    it("pedidos sem sessao recebem 401 e nao gastam a cota do IP", async () => {
      const limited = makeApp({ now: clock, limits: { booking: { limit: 2 } } });
      for (let i = 0; i < 3; i += 1) {
        expect((await api(limited).post("/api/appointments", body("09:00"))).status).toBe(401);
      }
      const session = await signIn(limited, "semcota@example.com");

      expect((await api(limited, session.cookie).post("/api/appointments", body("09:00"))).status).toBe(201);
    });

    it("limitador por usuario: independe do IP", async () => {
      const limited = makeApp({ now: clock, limits: { bookingUser: { limit: 1 } } });
      const session = await signIn(limited, "usuario@example.com");
      const limitedClient = api(limited, session.cookie);

      expect((await limitedClient.post("/api/appointments", body("09:00"))).status).toBe(201);
      expect((await limitedClient.post("/api/appointments", body("10:00"))).status).toBe(429);
    });
  });

  describe("GET /api/appointments", () => {
    it("upcoming: so ativos futuros do paciente, do mais proximo ao mais distante", async () => {
      await direct(maria, at("2030-03-08", "09:00"));
      await direct(maria, at("2030-03-06", "10:00"), { status: "CONFIRMED" });
      await direct(maria, at("2030-03-07", "10:00"), { status: "CANCELLED" });
      await direct(maria, at("2030-03-01", "10:00")); // passado
      await direct(joao, at("2030-03-05", "10:00")); // de outra pessoa

      const res = await client.get("/api/appointments?scope=upcoming");
      expect(res.status).toBe(200);
      expect(res.body.data.nextCursor).toBeNull();
      expect(res.body.data.appointments.map((a) => [a.startsAt, a.status])).toEqual([
        ["2030-03-06T13:00:00.000Z", "CONFIRMED"],
        ["2030-03-08T12:00:00.000Z", "REQUESTED"],
      ]);
    });

    it("history: passados em qualquer estado e cancelados, do mais recente ao mais antigo", async () => {
      await direct(maria, at("2030-03-01", "09:00"), { status: "COMPLETED" });
      await direct(maria, at("2030-03-02", "09:00"));
      await direct(maria, at("2030-03-20", "09:00"), { status: "CANCELLED" });
      await direct(maria, at("2030-03-21", "09:00")); // futuro ativo: nao entra
      await direct(joao, at("2030-03-02", "10:00"));

      const res = await client.get("/api/appointments?scope=history");
      expect(res.status).toBe(200);
      expect(res.body.data.appointments.map((a) => a.startsAt.slice(0, 10))).toEqual([
        "2030-03-20",
        "2030-03-02",
        "2030-03-01",
      ]);
      expect(res.body.data.appointments.every((a) => a.canCancel === false)).toBe(true);
    });

    it("history: pagina de 20 em 20 com cursor, sem repetir nem pular itens", async () => {
      for (let i = 0; i < 25; i += 1) {
        // Dois itens no mesmo instante exercitam o desempate por id.
        await direct(maria, new Date(at("2030-02-01", "09:00").getTime() - Math.floor(i / 2) * HOUR * 24), {
          status: "COMPLETED",
        });
      }

      const page1 = await client.get("/api/appointments?scope=history");
      expect(page1.body.data.appointments).toHaveLength(20);
      expect(page1.body.data.nextCursor).toEqual(expect.any(String));

      const page2 = await client.get(
        `/api/appointments?scope=history&cursor=${encodeURIComponent(page1.body.data.nextCursor)}`,
      );
      expect(page2.body.data.appointments).toHaveLength(5);
      expect(page2.body.data.nextCursor).toBeNull();

      const ids = [...page1.body.data.appointments, ...page2.body.data.appointments].map((a) => a.id);
      expect(new Set(ids).size).toBe(25);
    });

    it("422 para scope ausente/invalido e cursor invalido", async () => {
      for (const query of ["", "scope=todos", "scope=history&cursor=lixo", "scope=history&cursor=" + "A".repeat(200)]) {
        const res = await client.get(`/api/appointments?${query}`);
        expect(res.status, query).toBe(422);
      }
    });

    it("canCancel e cancelDeadline refletem a regra das 24 h", async () => {
      await direct(maria, new Date(NOW.getTime() + 24 * HOUR)); // exatamente 24 h
      await direct(maria, new Date(NOW.getTime() + 26 * HOUR));
      const res = await client.get("/api/appointments?scope=upcoming");
      const [soon, later] = res.body.data.appointments;
      expect(soon.canCancel).toBe(true);
      expect(soon.cancelDeadline).toBe(NOW.toISOString());
      expect(later.canCancel).toBe(true);
    });
  });

  describe("POST /api/appointments/:id/cancel", () => {
    it("o dono cancela ate 24 h antes", async () => {
      const created = await direct(maria, at(DAYS.tuesday, "14:00"));
      const res = await client.post(`/api/appointments/${created.id}/cancel`);

      expect(res.status).toBe(200);
      expect(res.body.data.appointment).toMatchObject({
        id: created.id,
        status: "CANCELLED",
        canCancel: false,
      });
      const saved = await prisma.appointment.findUniqueOrThrow({ where: { id: created.id } });
      expect(saved.cancelledBy).toBe("PATIENT");
      expect(saved.cancelledAt).toEqual(NOW);
    });

    it("funciona sem corpo e com corpo JSON vazio", async () => {
      const a = await direct(maria, at(DAYS.tuesday, "14:00"));
      const b = await direct(maria, at(DAYS.tuesday, "15:00"));
      expect((await client.post(`/api/appointments/${a.id}/cancel`)).status).toBe(200);
      expect((await client.post(`/api/appointments/${b.id}/cancel`, {})).status).toBe(200);
    });

    it("exatamente 24 h antes ainda pode; 1 ms depois nao", async () => {
      const edge = await direct(maria, new Date(NOW.getTime() + 24 * HOUR));
      expect((await client.post(`/api/appointments/${edge.id}/cancel`)).status).toBe(200);

      const closed = await direct(maria, new Date(NOW.getTime() + 24 * HOUR - 1));
      const res = await client.post(`/api/appointments/${closed.id}/cancel`);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("CANCEL_WINDOW_CLOSED");
      const saved = await prisma.appointment.findUniqueOrThrow({ where: { id: closed.id } });
      expect(saved.status).toBe("REQUESTED");
    });

    it("com menos de 24 h: 409 CANCEL_WINDOW_CLOSED (tambem para confirmado)", async () => {
      const created = await direct(maria, new Date(NOW.getTime() + 5 * HOUR), { status: "CONFIRMED" });
      const res = await client.post(`/api/appointments/${created.id}/cancel`);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("CANCEL_WINDOW_CLOSED");
    });

    it("404 para agendamento de outra pessoa, sem alterar nada (IDOR)", async () => {
      const others = await direct(joao, at(DAYS.tuesday, "14:00"));
      const res = await client.post(`/api/appointments/${others.id}/cancel`);

      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe("NOT_FOUND");
      const saved = await prisma.appointment.findUniqueOrThrow({ where: { id: others.id } });
      expect(saved.status).toBe("REQUESTED");
    });

    it("404 para id inexistente e 422 para id malformado", async () => {
      const missing = await client.post("/api/appointments/7b0f3c0e-5b7a-4a3e-9d1a-0c2f1f6f1a11/cancel");
      expect(missing.status).toBe(404);
      const malformed = await client.post("/api/appointments/abc/cancel");
      expect(malformed.status).toBe(422);
      expect(malformed.body.error.code).toBe("VALIDATION_ERROR");
    });

    it("409 NOT_CANCELLABLE: ja cancelado, realizado ou passado", async () => {
      for (const [status, startsAt] of [
        ["CANCELLED", at(DAYS.tuesday, "14:00")],
        ["COMPLETED", at(DAYS.tuesday, "15:00")],
        ["REQUESTED", at("2030-03-01", "09:00")],
      ]) {
        const row = await direct(maria, startsAt, { status });
        const res = await client.post(`/api/appointments/${row.id}/cancel`);
        expect([res.status, res.body.error.code], status).toEqual([409, "NOT_CANCELLABLE"]);
      }
    });

    it("cancelar duas vezes: segundo e 409 NOT_CANCELLABLE", async () => {
      const row = await direct(maria, at(DAYS.tuesday, "14:00"));
      expect((await client.post(`/api/appointments/${row.id}/cancel`)).status).toBe(200);
      const again = await client.post(`/api/appointments/${row.id}/cancel`);
      expect([again.status, again.body.error.code]).toEqual([409, "NOT_CANCELLABLE"]);
    });
  });

  describe("exige sessao", () => {
    it("401 UNAUTHENTICATED em todas as rotas sem cookie", async () => {
      const anon = api(app);
      const id = "7b0f3c0e-5b7a-4a3e-9d1a-0c2f1f6f1a11";
      const responses = [
        await anon.get("/api/services"),
        await anon.get("/api/professionals"),
        await anon.get(`/api/availability/days?from=${DAYS.tuesday}&to=${DAYS.tuesday}`),
        await anon.get(`/api/availability?date=${DAYS.tuesday}&serviceId=${clinic.short.id}`),
        await anon.post("/api/appointments", body("09:00")),
        await anon.get("/api/appointments?scope=upcoming"),
        await anon.post(`/api/appointments/${id}/cancel`),
        await anon.patch("/api/auth/me", { name: "Novo Nome" }),
      ];
      for (const res of responses) {
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe("UNAUTHENTICATED");
      }
      expect(await prisma.appointment.count()).toBe(0);
    });
  });
});
