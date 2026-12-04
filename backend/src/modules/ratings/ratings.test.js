import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { makeApp, resetDb } from "../../../test/helpers.js";
import { NOW, api, clock, insertAppointment, seedClinic, signIn } from "../../../test/scheduling.js";

const DAY = 24 * 60 * 60 * 1000;
const ID = "00000000-0000-4000-8000-000000000000";

describe("nota do paciente (NPS) no site", () => {
  const app = makeApp({ now: clock });
  let clinic;
  let maria;
  let joao;
  let client;
  let joaoClient;

  const done = (patient, daysAgo, status = "COMPLETED") =>
    insertAppointment({
      patientId: patient.id,
      professionalId: clinic.professional.id,
      serviceId: clinic.short.id,
      startsAt: new Date(NOW.getTime() - daysAgo * DAY),
      status,
    });
  const rate = (who, id, body) => who.post(`/api/appointments/${id}/rating`, body);

  beforeEach(async () => {
    await resetDb();
    clinic = await seedClinic();
    maria = await signIn(app);
    joao = await signIn(app, "joao@example.com");
    client = api(app, maria.cookie);
    joaoClient = api(app, joao.cookie);
  });

  describe("GET /api/ratings/pending", () => {
    it("401 sem sessao; null quando nao ha nada para avaliar", async () => {
      expect((await api(app).get("/api/ratings/pending")).status).toBe(401);
      const res = await client.get("/api/ratings/pending");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ data: { appointment: null } });
    });

    it("devolve a consulta realizada mais recente dos ultimos 30 dias, sem nota", async () => {
      await done(maria, 10);
      const recent = await done(maria, 2);
      await done(maria, 5);

      const res = await client.get("/api/ratings/pending");

      expect(res.body.data.appointment).toEqual({
        id: recent.id,
        startsAt: recent.startsAt.toISOString(),
        service: { name: "Procedimento curto" },
      });
      expect(Object.keys(res.body.data.appointment).sort()).toEqual(["id", "service", "startsAt"]);
    });

    it("pula a que ja foi respondida e depois da resposta nao ha mais nada", async () => {
      const older = await done(maria, 10);
      const recent = await done(maria, 2);
      expect((await rate(client, recent.id, { score: 9 })).status).toBe(201);
      expect((await client.get("/api/ratings/pending")).body.data.appointment.id).toBe(older.id);

      await rate(client, older.id, { score: 8 });
      expect((await client.get("/api/ratings/pending")).body.data.appointment).toBeNull();
    });

    it("so as realizadas, de ate 30 dias, do proprio paciente", async () => {
      await done(maria, 31); // fora do prazo
      await done(maria, 1, "CONFIRMED");
      await done(maria, 1, "NO_SHOW");
      await done(maria, 1, "CANCELLED");
      await done(joao, 1); // de outra pessoa
      await prisma.appointment.create({
        data: {
          patientId: null,
          guestName: "Avulso",
          guestPhone: "+5583988081231",
          source: "OFFSITE",
          professionalId: clinic.professional.id,
          serviceId: clinic.short.id,
          startsAt: new Date(NOW.getTime() - DAY),
          endsAt: new Date(NOW.getTime() - DAY + 3600000),
          status: "COMPLETED",
        },
      });

      expect((await client.get("/api/ratings/pending")).body.data.appointment).toBeNull();
      const mine = await done(maria, 30);
      expect((await client.get("/api/ratings/pending")).body.data.appointment.id).toBe(mine.id);
    });

    it("o cookie da equipe nao vale no site", async () => {
      const res = await api(app, `admin_sid=${"A".repeat(43)}`).get("/api/ratings/pending");
      expect(res.status).toBe(401);
    });
  });

  describe("POST /api/appointments/:id/rating", () => {
    it("201 com a nota gravada, ligada a consulta, na hora do servidor", async () => {
      const row = await done(maria, 2);

      const res = await rate(client, row.id, { score: 9 });

      expect(res.status).toBe(201);
      expect(res.body).toEqual({ data: { rating: { score: 9, createdAt: NOW.toISOString() } } });
      const saved = await prisma.appointmentRating.findUniqueOrThrow({ where: { appointmentId: row.id } });
      expect(saved).toMatchObject({ score: 9, createdAt: NOW });
    });

    it("aceita as duas pontas, 0 e 10", async () => {
      const a = await done(maria, 2);
      const b = await done(maria, 3);
      expect((await rate(client, a.id, { score: 0 })).body.data.rating.score).toBe(0);
      expect((await rate(client, b.id, { score: 10 })).body.data.rating.score).toBe(10);
    });

    it("422: fora de 0 a 10, nao inteiro, de outro tipo, ausente ou com campo a mais (nao existe texto livre)", async () => {
      const row = await done(maria, 2);
      for (const body of [{ score: -1 }, { score: 11 }, { score: 5.5 }, { score: "9" }, { score: null }, {}, { score: 9, comment: "otimo" }, { score: 9, text: "x" }, { score: 9, appointmentId: ID }, { score: 9, patientId: ID }]) {
        const res = await rate(client, row.id, body);
        expect(res.status, JSON.stringify(body)).toBe(422);
        expect(res.body.error.details.every((d) => "field" in d && "message" in d)).toBe(true);
      }
      expect(await prisma.appointmentRating.count()).toBe(0);
      expect((await rate(client, "nao-e-uuid", { score: 9 })).status).toBe(422);
    });

    it("404 para consulta inexistente, de outra pessoa ou avulsa (igual a nao existir); 401 sem sessao", async () => {
      const others = await done(joao, 2);
      const guest = await prisma.appointment.create({
        data: {
          patientId: null,
          guestName: "Avulso",
          guestPhone: "+5583988081231",
          source: "OFFSITE",
          professionalId: clinic.professional.id,
          serviceId: clinic.short.id,
          startsAt: new Date(NOW.getTime() - DAY),
          endsAt: new Date(NOW.getTime() - DAY + 3600000),
          status: "COMPLETED",
        },
      });

      for (const id of [ID, others.id, guest.id]) {
        const res = await rate(client, id, { score: 9 });
        expect(res.status, id).toBe(404);
      }
      expect((await rate(api(app), others.id, { score: 9 })).status).toBe(401);
      expect(await prisma.appointmentRating.count()).toBe(0);
    });

    it("409 RATING_NOT_ALLOWED: consulta nao realizada ou realizada ha mais de 30 dias", async () => {
      const cases = [await done(maria, 1, "CONFIRMED"), await done(maria, 1, "NO_SHOW"), await done(maria, 1, "CANCELLED"), await done(maria, 1, "REQUESTED"), await done(maria, 31, "COMPLETED")];
      for (const row of cases) {
        const res = await rate(client, row.id, { score: 9 });
        expect(res.status, row.status).toBe(409);
        expect(res.body.error.code).toBe("RATING_NOT_ALLOWED");
      }
      expect((await rate(client, (await done(maria, 30)).id, { score: 9 })).status).toBe(201); // no limite
    });

    it("409 ALREADY_RATED: uma nota por consulta, sem mudar depois", async () => {
      const row = await done(maria, 2);
      await rate(client, row.id, { score: 9 });

      const again = await rate(client, row.id, { score: 2 });

      expect(again.status).toBe(409);
      expect(again.body.error.code).toBe("ALREADY_RATED");
      expect((await prisma.appointmentRating.findUniqueOrThrow({ where: { appointmentId: row.id } })).score).toBe(9);
    });

    it("duas respostas ao mesmo tempo para a mesma consulta: uma 201 e uma 409", async () => {
      const row = await done(maria, 2);
      const results = await Promise.all([rate(client, row.id, { score: 9 }), rate(client, row.id, { score: 3 })]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(await prisma.appointmentRating.count()).toBe(1);
    });

    it("so a consulta propria: o outro paciente nao responde por ela", async () => {
      const row = await done(maria, 2);
      expect((await rate(joaoClient, row.id, { score: 10 })).status).toBe(404);
    });

    it("limite por paciente (os mesmos de criar e cancelar): o 429 vem com Retry-After", async () => {
      const limited = makeApp({ now: clock, limits: { bookingUser: { limit: 2 } } });
      const me = api(limited, (await signIn(limited, "limite@example.com")).cookie);
      const mine = await prisma.user.findUniqueOrThrow({ where: { email: "limite@example.com" } });
      const rows = [];
      for (const days of [1, 2, 3]) {
        rows.push(
          await insertAppointment({
            patientId: mine.id,
            professionalId: clinic.professional.id,
            serviceId: clinic.short.id,
            startsAt: new Date(NOW.getTime() - days * DAY),
            status: "COMPLETED",
          }),
        );
      }
      expect((await rate(me, rows[0].id, { score: 9 })).status).toBe(201);
      expect((await rate(me, rows[1].id, { score: 9 })).status).toBe(201);
      const blocked = await rate(me, rows[2].id, { score: 9 });
      expect(blocked.status).toBe(429);
      expect(blocked.body.error.code).toBe("TOO_MANY_REQUESTS");
      expect(blocked.headers["retry-after"]).toBeDefined();
    });

    it("pedido sem sessao nao gasta a cota do IP", async () => {
      const limited = makeApp({ now: clock, limits: { booking: { limit: 1 } } });
      const row = await done(maria, 2);
      for (let i = 0; i < 3; i += 1) expect((await rate(api(limited), row.id, { score: 9 })).status).toBe(401);
    });

    it("a nota nao e acao da equipe: nao entra na auditoria", async () => {
      const row = await done(maria, 2);
      const res = await client.post(`/api/appointments/${row.id}/rating`, { score: 9 });
      expect(res.status).toBe(201);
      // A nota nao e acao da equipe: nao entra na auditoria (ligaria a nota a uma pessoa da equipe).
      expect(await prisma.auditLog.count()).toBe(0);
    });
  });

  describe("o paciente continua sem ver dinheiro nem nota alheia", () => {
    it("a resposta da agenda dele nao traz a nota", async () => {
      const row = await done(maria, 2);
      await rate(client, row.id, { score: 4 });
      const history = await client.get("/api/appointments?scope=history");
      expect(JSON.stringify(history.body)).not.toMatch(/score|rating|nps/i);
    });
  });
});
