import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { DAYS, DAY, HOUR, MONEY_KEY, allKeys, at, insertAppointment, insertGuest, setupAgenda } from "../../../test/agenda.js";

const MINUTE = 60 * 1000;

describe("agenda do painel: leitura (GET /api/admin/...)", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAgenda();
  });

  describe("GET /appointments", () => {
    const list = (who, query) => who.get(`/api/admin/appointments?${new URLSearchParams(query)}`);

    it("401 sem sessao; 200 para a proprietaria e para a recepcao", async () => {
      const query = { from: DAYS.monday, to: DAYS.sunday };
      expect((await list(ctx.anonymous, query)).status).toBe(401);
      expect((await list(ctx.asOwner, query)).status).toBe(200);
      expect((await list(ctx.asReception, query)).status).toBe(200);
    });

    it("from e to sao dias INCLUSIVE: o ultimo dia entra inteiro, ate 23:59 local", async () => {
      const lastNight = await insertAppointment(ctx, { startsAt: at(DAYS.sunday, "23:30") }); // 02:30Z do dia seguinte
      const nextMidnight = await insertAppointment(ctx, { startsAt: at(DAYS.nextMonday, "00:00") });
      const firstMorning = await insertAppointment(ctx, { startsAt: at(DAYS.monday, "00:00") });

      const res = await list(ctx.asOwner, { from: DAYS.monday, to: DAYS.sunday });

      expect(res.body.data.timeZone).toBe("America/Fortaleza");
      expect(res.body.data.appointments.map((a) => a.id)).toEqual([firstMorning.id, lastNight.id]);
      expect(res.body.data.appointments.map((a) => a.id)).not.toContain(nextMidnight.id);
    });

    it("um unico dia (from igual a to) funciona e vem ordenado por inicio", async () => {
      const later = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "15:00") });
      const earlier = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "09:00") });
      const res = await list(ctx.asOwner, { from: DAYS.tuesday, to: DAYS.tuesday });
      expect(res.body.data.appointments.map((a) => a.id)).toEqual([earlier.id, later.id]);
    });

    it("traz todos os estados e filtra por status (lista separada por virgula)", async () => {
      const statuses = ["REQUESTED", "PENDING_APPROVAL", "CONFIRMED", "COMPLETED", "NO_SHOW", "CANCELLED", "DECLINED"];
      for (const [index, status] of statuses.entries()) {
        await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, `${String(9 + index).padStart(2, "0")}:00`), status });
      }
      const all = await list(ctx.asOwner, { from: DAYS.tuesday, to: DAYS.tuesday });
      expect(all.body.data.appointments.map((a) => a.status)).toEqual(statuses);

      const some = await list(ctx.asOwner, { from: DAYS.tuesday, to: DAYS.tuesday, status: "CANCELLED,DECLINED" });
      expect(some.body.data.appointments.map((a) => a.status)).toEqual(["CANCELLED", "DECLINED"]);
    });

    it("422 para data invalida, periodo invertido, mais de 31 dias, status desconhecido e campo extra", async () => {
      const bad = [
        { from: "2030-02-30", to: DAYS.monday },
        { from: DAYS.sunday, to: DAYS.monday },
        { from: "2030-03-01", to: "2030-04-01" }, // 32 dias
        { from: DAYS.monday, to: DAYS.sunday, status: "TUDO" },
        { from: DAYS.monday, to: DAYS.sunday, status: "CONFIRMED,TUDO" },
        { from: DAYS.monday, to: DAYS.sunday, extra: "1" },
        { from: DAYS.monday },
        {},
      ];
      for (const query of bad) {
        const res = await list(ctx.asOwner, query);
        expect(res.status, JSON.stringify(query)).toBe(422);
        expect(res.body.error.details.every((d) => "field" in d && "message" in d)).toBe(true);
      }
      expect((await list(ctx.asOwner, { from: "2030-03-01", to: "2030-03-31" })).status).toBe(200); // 31 dias
    });

    it("paciente com conta: nome e telefone, nunca o e-mail; avulso: nome e telefone informados", async () => {
      await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "09:00") });
      await insertGuest(ctx, { startsAt: at(DAYS.tuesday, "10:00"), createdByStaffId: ctx.staff.reception.id, status: "PENDING_APPROVAL" });

      const res = await list(ctx.asReception, { from: DAYS.tuesday, to: DAYS.tuesday });
      const [account, guest] = res.body.data.appointments;

      expect(account).toMatchObject({
        status: "REQUESTED",
        source: "SITE",
        patient: { type: "ACCOUNT", name: "Maria Paciente", phone: "+5583988081231" },
        createdBy: null,
        service: { name: "Procedimento curto" },
        professional: { name: "Profissional Teste" },
      });
      expect(guest).toMatchObject({
        source: "OFFSITE",
        patient: { type: "GUEST", name: "Paciente Avulso", phone: "+5583988081231" },
        createdBy: { id: ctx.staff.reception.id, name: "Carla Recepcao" },
      });
      expect(Object.keys(account).sort()).toEqual(
        ["allowedActions", "createdAt", "createdBy", "endsAt", "faceRegions", "faceRegionsDeferred", "id", "patient", "professional", "service", "source", "startsAt", "status"].sort(),
      );
      expect(JSON.stringify(res.body)).not.toContain("paciente@example.com");
    });

    it("janela da recepcao: de 60 dias atras a 180 a frente (a proprietaria nao tem limite)", async () => {
      // Hoje (na clinica) e 2030-03-04: 60 dias atras = 2030-01-03; 180 a frente = 2030-08-31.
      const inside = { from: "2030-01-03", to: "2030-01-20" };
      const tooOld = { from: "2030-01-02", to: "2030-01-20" };
      const tooFar = { from: "2030-08-20", to: "2030-09-01" };

      expect((await list(ctx.asReception, inside)).status).toBe(200);
      expect((await list(ctx.asReception, { from: "2030-08-01", to: "2030-08-31" })).status).toBe(200);
      for (const query of [tooOld, tooFar]) {
        const res = await list(ctx.asReception, query);
        expect(res.status).toBe(403);
        expect(res.body.error.code).toBe("FORBIDDEN");
        expect(res.body.data).toBeUndefined();
        expect((await list(ctx.asOwner, query)).status).toBe(200);
      }
    });
  });

  describe("GET /appointments/:id", () => {
    it("200 com a consulta; 404 se nao existe; 422 se o id e malformado", async () => {
      const row = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "09:00") });
      const res = await ctx.asOwner.get(`/api/admin/appointments/${row.id}`);

      expect(res.status).toBe(200);
      expect(res.body.data.appointment).toMatchObject({ id: row.id, status: "REQUESTED" });
      expect((await ctx.asOwner.get("/api/admin/appointments/00000000-0000-4000-8000-000000000000")).status).toBe(404);
      expect((await ctx.asOwner.get("/api/admin/appointments/nao-e-uuid")).status).toBe(422);
      expect((await ctx.anonymous.get(`/api/admin/appointments/${row.id}`)).status).toBe(401);
    });

    it("a recepcao recebe 403 fora da janela e a proprietaria, 200", async () => {
      const old = await insertAppointment(ctx, { startsAt: new Date(at(DAYS.monday, "09:00").getTime() - 100 * DAY), status: "COMPLETED" });
      const far = await insertAppointment(ctx, { startsAt: new Date(at(DAYS.monday, "09:00").getTime() + 200 * DAY) });

      for (const row of [old, far]) {
        expect((await ctx.asReception.get(`/api/admin/appointments/${row.id}`)).status).toBe(403);
        expect((await ctx.asOwner.get(`/api/admin/appointments/${row.id}`)).status).toBe(200);
      }
    });
  });

  describe("GET /appointments/pending", () => {
    it("separa pedidos do site, aguardando aprovacao e consultas sem resultado", async () => {
      const requested = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "09:00") });
      const pending = await insertGuest(ctx, { startsAt: at(DAYS.tuesday, "10:00"), status: "PENDING_APPROVAL", createdByStaffId: ctx.staff.reception.id });
      const finished = await insertAppointment(ctx, { startsAt: new Date(NOW_MS() - 3 * HOUR), status: "CONFIRMED" });
      await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "11:00"), status: "CONFIRMED" }); // futura: nao conta
      await insertAppointment(ctx, { startsAt: new Date(NOW_MS() - 5 * HOUR), status: "COMPLETED" });
      await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "12:00"), status: "CANCELLED" });

      const res = await ctx.asOwner.get("/api/admin/appointments/pending");

      expect(res.status).toBe(200);
      expect(res.body.data.requested.map((a) => a.id)).toEqual([requested.id]);
      expect(res.body.data.pendingApproval.map((a) => a.id)).toEqual([pending.id]);
      expect(res.body.data.awaitingOutcome.map((a) => a.id)).toEqual([finished.id]);
      expect(res.body.data.nextCursor).toBeNull();
    });

    it("uma consulta confirmada so entra em 'sem resultado' depois de TERMINAR", async () => {
      // Comecou ha 40 min e dura 60: ainda nao terminou (termina daqui a 20 min).
      await insertAppointment(ctx, { startsAt: new Date(NOW_MS() - 40 * MINUTE), status: "CONFIRMED" });
      expect((await ctx.asOwner.get("/api/admin/appointments/pending")).body.data.awaitingOutcome).toEqual([]);
      ctx.clock.advance(21 * MINUTE);
      expect((await ctx.asOwner.get("/api/admin/appointments/pending")).body.data.awaitingOutcome).toHaveLength(1);
    });

    it("a recepcao so ve a janela dela; a proprietaria ve tudo", async () => {
      const old = await insertAppointment(ctx, { startsAt: new Date(NOW_MS() - 100 * DAY), status: "REQUESTED" });
      const recent = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "09:00") });

      const owner = await ctx.asOwner.get("/api/admin/appointments/pending");
      const reception = await ctx.asReception.get("/api/admin/appointments/pending");

      expect(owner.body.data.requested.map((a) => a.id).sort()).toEqual([old.id, recent.id].sort());
      expect(reception.body.data.requested.map((a) => a.id)).toEqual([recent.id]);
    });

    it("pagina com UM cursor global: ate 100 por grupo, sem repetir nem perder", async () => {
      const base = at(DAYS.tuesday, "09:00").getTime();
      await prisma.appointment.createMany({
        data: Array.from({ length: 105 }, (_, i) => ({
          patientId: ctx.patient.id,
          professionalId: ctx.clinic.professional.id,
          serviceId: ctx.clinic.short.id,
          startsAt: new Date(base + i * 60 * MINUTE),
          endsAt: new Date(base + (i + 1) * 60 * MINUTE),
          status: "REQUESTED",
        })),
      });
      await insertGuest(ctx, { startsAt: at("2030-03-06", "09:00"), status: "PENDING_APPROVAL", createdByStaffId: ctx.staff.reception.id });

      const first = await ctx.asOwner.get("/api/admin/appointments/pending");
      expect(first.body.data.requested).toHaveLength(100);
      expect(first.body.data.pendingApproval).toHaveLength(1);
      expect(typeof first.body.data.nextCursor).toBe("string");
      expect(Object.keys(first.body.data).sort()).toEqual(["awaitingOutcome", "nextCursor", "pendingApproval", "requested"]);

      const second = await ctx.asOwner.get(`/api/admin/appointments/pending?cursor=${first.body.data.nextCursor}`);
      expect(second.body.data.requested).toHaveLength(5);
      expect(second.body.data.pendingApproval).toEqual([]); // grupo que ja acabou nao volta
      expect(second.body.data.nextCursor).toBeNull();

      const ids = [...first.body.data.requested, ...second.body.data.requested].map((a) => a.id);
      expect(new Set(ids).size).toBe(105);
    });

    it("422 para cursor invalido ou com campo a mais", async () => {
      const forged = Buffer.from(JSON.stringify({ r: null, p: null, a: null, x: 1 })).toString("base64url");
      for (const cursor of ["lixo", forged, "A".repeat(700), Buffer.from("[]").toString("base64url")]) {
        expect((await ctx.asOwner.get(`/api/admin/appointments/pending?cursor=${cursor}`)).status).toBe(422);
      }
    });
  });

  describe("GET /appointments/pending-count", () => {
    it("devolve tres numeros e respeita a janela da recepcao", async () => {
      await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "09:00") });
      await insertAppointment(ctx, { startsAt: new Date(NOW_MS() - 100 * DAY), status: "REQUESTED" });
      await insertGuest(ctx, { startsAt: at(DAYS.tuesday, "10:00"), status: "PENDING_APPROVAL", createdByStaffId: ctx.staff.reception.id });
      await insertAppointment(ctx, { startsAt: new Date(NOW_MS() - 3 * HOUR), status: "CONFIRMED" });

      const owner = await ctx.asOwner.get("/api/admin/appointments/pending-count");
      const reception = await ctx.asReception.get("/api/admin/appointments/pending-count");

      expect(owner.body.data).toEqual({ requested: 2, pendingApproval: 1, awaitingOutcome: 1 });
      expect(reception.body.data).toEqual({ requested: 1, pendingApproval: 1, awaitingOutcome: 1 });
      expect((await ctx.anonymous.get("/api/admin/appointments/pending-count")).status).toBe(401);
    });

    it("NAO renova a sessao: a consulta automatica nao mantem a sessao viva", async () => {
      const lastSeen = async () => (await prisma.staffSession.findFirstOrThrow({ where: { staffUserId: ctx.staff.reception.id } })).lastSeenAt;
      const before = await lastSeen();

      ctx.clock.advance(10 * MINUTE);
      expect((await ctx.asReception.get("/api/admin/appointments/pending-count")).status).toBe(200);
      expect(await lastSeen()).toEqual(before);

      // 31 min depois do ultimo uso REAL: a sessao venceu, mesmo com o contador consultando.
      ctx.clock.advance(21 * MINUTE);
      expect((await ctx.asReception.get("/api/admin/appointments/pending-count")).status).toBe(401);
    });

    it("as outras rotas de leitura renovam a sessao normalmente", async () => {
      ctx.clock.advance(10 * MINUTE);
      await ctx.asReception.get("/api/admin/appointments/pending");
      const row = await prisma.staffSession.findFirstOrThrow({ where: { staffUserId: ctx.staff.reception.id } });
      expect(row.lastSeenAt).toEqual(ctx.clock());
    });
  });

  describe("GET /services e /professionals", () => {
    it("servicos com categoria como no site, duracao e ativo, e SEM preco", async () => {
      await prisma.service.update({ where: { id: ctx.clinic.short.id }, data: { priceCents: 98765 } });
      await prisma.service.update({ where: { id: ctx.clinic.long.id }, data: { active: false } });

      const res = await ctx.asReception.get("/api/admin/services");

      expect(res.status).toBe(200);
      expect(res.body.data.services).toEqual([
        { id: ctx.clinic.short.id, name: "Procedimento curto", category: "DENTISTRY", durationMinutes: 60, active: true, faceRegions: [] },
        { id: ctx.clinic.long.id, name: "Procedimento longo", category: "FACIAL_HARMONIZATION", durationMinutes: 120, active: false, faceRegions: [] },
      ]);
      expect(JSON.stringify(res.body)).not.toContain("98765");
    });

    it("profissionais ativas, so id e nome", async () => {
      await prisma.professional.create({ data: { name: "Inativa", active: false } });
      const res = await ctx.asOwner.get("/api/admin/professionals");
      expect(res.body.data.professionals).toEqual([{ id: ctx.clinic.professional.id, name: "Profissional Teste" }]);
      expect((await ctx.anonymous.get("/api/admin/professionals")).status).toBe(401);
    });
  });

  it("nenhum GET altera o banco (fora a renovacao de last_seen_at, que o contador nem faz)", async () => {
    await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "09:00") });
    const row = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "10:00") });
    const snapshot = async () =>
      JSON.stringify([
        await prisma.appointment.findMany({ orderBy: { id: "asc" } }),
        await prisma.scheduleBlock.findMany(),
        await prisma.auditLog.findMany(),
        await prisma.service.findMany({ orderBy: { id: "asc" } }),
      ]);
    const before = await snapshot();

    for (const path of [
      `/api/admin/appointments?from=${DAYS.monday}&to=${DAYS.sunday}`,
      "/api/admin/appointments/pending",
      "/api/admin/appointments/pending-count",
      `/api/admin/appointments/${row.id}`,
      "/api/admin/services",
      "/api/admin/professionals",
      `/api/admin/blocks?from=${DAYS.monday}&to=${DAYS.sunday}`,
    ]) {
      expect((await ctx.asOwner.get(path)).status, path).toBe(200);
    }
    expect(await snapshot()).toBe(before);
  });

  it("nenhuma resposta de leitura traz chave de valor, para nenhum perfil", async () => {
    await prisma.service.update({ where: { id: ctx.clinic.short.id }, data: { priceCents: 98765 } });
    const row = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "09:00") });
    await insertAppointment(ctx, { startsAt: new Date(NOW_MS() - 3 * HOUR), status: "COMPLETED" });
    await prisma.financeEntry.create({
      data: { kind: "INCOME", amountCents: 987654, occurredOn: new Date("2030-03-04"), appointmentId: row.id, createdByStaffId: ctx.staff.owner.id },
    });

    const paths = [
      `/api/admin/appointments?from=${DAYS.monday}&to=${DAYS.sunday}`,
      "/api/admin/appointments/pending",
      "/api/admin/appointments/pending-count",
      `/api/admin/appointments/${row.id}`,
      "/api/admin/services",
      "/api/admin/professionals",
      `/api/admin/blocks?from=${DAYS.monday}&to=${DAYS.sunday}`,
    ];
    for (const who of [ctx.asOwner, ctx.asReception]) {
      for (const path of paths) {
        const res = await who.get(path);
        expect(res.status, path).toBe(200);
        const bad = [...allKeys(res.body)].filter((key) => MONEY_KEY.test(key));
        expect(bad, path).toEqual([]);
        // Canario: o valor lancado nao aparece em nenhum corpo.
        expect(JSON.stringify(res.body), path).not.toMatch(/987654|9876,54|9\.876,54|98765/);
      }
    }
  });
});

// Instante do relogio falso (segunda-feira 2030-03-04, 09:00 na clinica).
function NOW_MS() {
  return at(DAYS.monday, "09:00").getTime();
}
