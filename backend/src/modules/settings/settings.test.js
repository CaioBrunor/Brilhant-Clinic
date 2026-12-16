import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { api } from "../../../test/scheduling.js";
import {
  DAY,
  DAYS,
  HOUR,
  MONEY_KEY,
  allKeys,
  at,
  holdProfessionalLock,
  insertAppointment,
  setupAgenda,
  stillPending,
} from "../../../test/agenda.js";

const SET = "/api/admin/settings";
const NOW_MS = at(DAYS.monday, "09:00").getTime();
const GHOST = "00000000-0000-4000-8000-000000000000";

describe("configuracoes (/api/admin/settings)", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAgenda();
    await prisma.auditLog.deleteMany();
  });

  const patch = (id, body, who = ctx.asOwner) => who.patch(`${SET}/services/${id}`, body);
  const putHours = (periods, who = ctx.asOwner, professionalId = ctx.clinic.professional.id) =>
    who.put(`${SET}/working-hours`, { professionalId, periods });
  const getHours = (who = ctx.asOwner, professionalId = ctx.clinic.professional.id) =>
    who.get(`${SET}/working-hours?professionalId=${professionalId}`);
  const weekHours = [
    ...[1, 2, 3, 4, 5].flatMap((weekday) => [
      { weekday, start: "09:00", end: "12:00" },
      { weekday, start: "14:00", end: "19:00" },
    ]),
    { weekday: 6, start: "09:00", end: "13:00" },
  ];

  describe("so a proprietaria", () => {
    it("recepcao 403 (antes de validar) e anonimo 401 em todas as rotas", async () => {
      const calls = [
        (who) => who.get(`${SET}/services`),
        (who) => who.patch(`${SET}/services/nao-e-uuid`, { lixo: 1 }),
        (who) => who.get(`${SET}/working-hours`),
        (who) => who.put(`${SET}/working-hours`, { lixo: 1 }),
      ];
      for (const call of calls) {
        const res = await call(ctx.asReception);
        expect(res.status).toBe(403);
        expect(res.body).toEqual({ error: { code: "FORBIDDEN", message: "Sem permissão para esta ação." } });
        expect((await call(ctx.anonymous)).status).toBe(401);
      }
    });
  });

  describe("procedimentos", () => {
    it("lista com duracao, preco (nulo = a confirmar) e ativo; nome e categoria so para exibir", async () => {
      await prisma.service.update({ where: { id: ctx.clinic.short.id }, data: { priceCents: 35000 } });
      await prisma.service.update({ where: { id: ctx.clinic.long.id }, data: { active: false } });

      const res = await ctx.asOwner.get(`${SET}/services`);

      expect(res.status).toBe(200);
      expect(res.body.data.services).toEqual([
        { id: ctx.clinic.short.id, name: "Procedimento curto", category: "DENTISTRY", durationMinutes: 60, priceCents: 35000, active: true, faceRegions: expect.any(Array) },
        { id: ctx.clinic.long.id, name: "Procedimento longo", category: "FACIAL_HARMONIZATION", durationMinutes: 120, priceCents: null, active: false, faceRegions: expect.any(Array) },
      ]);
    });

    it("edita duracao, preco e ativo, juntos ou separados; devolve o procedimento", async () => {
      const id = ctx.clinic.short.id;
      expect((await patch(id, { durationMinutes: 90 })).body.data.service).toMatchObject({ id, durationMinutes: 90, priceCents: null, active: true });
      expect((await patch(id, { priceCents: 42000 })).body.data.service).toMatchObject({ durationMinutes: 90, priceCents: 42000 });
      expect((await patch(id, { priceCents: null })).body.data.service.priceCents).toBeNull();
      expect((await patch(id, { durationMinutes: 45, priceCents: 1, active: false })).body.data.service).toEqual({
        id,
        name: "Procedimento curto",
        category: "DENTISTRY",
        durationMinutes: 45,
        priceCents: 1,
        active: false,
        faceRegions: expect.any(Array),
      });
    });

    it("422: duracao fora de 15-480 ou fora do passo de 15, preco invalido, campos nao editaveis (nome, slug) e corpo vazio", async () => {
      const id = ctx.clinic.short.id;
      for (const body of [
        {},
        { durationMinutes: 0 },
        { durationMinutes: 10 },
        { durationMinutes: 50 },
        { durationMinutes: 495 },
        { durationMinutes: 60.5 },
        { durationMinutes: "60" },
        { priceCents: 0 },
        { priceCents: -5 },
        { priceCents: 100_000_001 },
        { priceCents: 10.5 },
        { priceCents: "100" },
        { active: "sim" },
        { name: "Outro nome" },
        { slug: "outro" },
        { category: "DENTISTRY" },
        { sortOrder: 3 },
      ]) {
        expect((await patch(id, body)).status, JSON.stringify(body)).toBe(422);
      }
      expect(await prisma.service.findUniqueOrThrow({ where: { id } })).toMatchObject({ durationMinutes: 60, priceCents: null, active: true, name: "Procedimento curto" });
    });

    it("404 se o procedimento nao existe; 422 com id malformado", async () => {
      expect((await patch(GHOST, { active: false })).status).toBe(404);
      expect((await patch("nao-e-uuid", { active: false })).status).toBe(422);
    });

    it("auditoria: so os NOMES dos campos, nunca o preco nem a duracao", async () => {
      await patch(ctx.clinic.short.id, { priceCents: 987654, durationMinutes: 90 });
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "settings.service_updated" } });
      expect(audit).toMatchObject({ actorStaffId: ctx.staff.owner.id, entityId: ctx.clinic.short.id, entityType: "service" });
      expect(JSON.parse(audit.details)).toEqual({ fields: ["durationMinutes", "priceCents"] });
      expect(audit.details).not.toMatch(/987654|90/);
    });

    describe("efeito no site e nas consultas ja gravadas", () => {
      const siteServices = async () => (await api(ctx.app, ctx.patient.cookie).get("/api/services")).body.data.services;

      it("o preco salvo aparece em GET /api/services do site; nulo volta a 'a confirmar'", async () => {
        const find = async () => (await siteServices()).find((s) => s.id === ctx.clinic.short.id);
        expect((await find()).priceCents).toBeNull();

        await patch(ctx.clinic.short.id, { priceCents: 35000 });
        expect((await find()).priceCents).toBe(35000);

        await patch(ctx.clinic.short.id, { priceCents: null });
        expect((await find()).priceCents).toBeNull();
      });

      it("desativar tira o procedimento do site; reativar devolve", async () => {
        await patch(ctx.clinic.long.id, { active: false });
        expect((await siteServices()).map((s) => s.id)).toEqual([ctx.clinic.short.id]);
        await patch(ctx.clinic.long.id, { active: true });
        expect((await siteServices()).map((s) => s.id).sort()).toEqual([ctx.clinic.short.id, ctx.clinic.long.id].sort());
      });

      it("mudar a duracao vale so para os pedidos NOVOS: a consulta gravada mantem o horario e o fim", async () => {
        const existing = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "09:00"), status: "CONFIRMED" });
        const before = await prisma.appointment.findUniqueOrThrow({ where: { id: existing.id } });

        await patch(ctx.clinic.short.id, { durationMinutes: 120 });

        const after = await prisma.appointment.findUniqueOrThrow({ where: { id: existing.id } });
        expect(after.endsAt).toEqual(before.endsAt);
        expect(after.endsAt.getTime() - after.startsAt.getTime()).toBe(HOUR);

        const patient = api(ctx.app, ctx.patient.cookie);
        const slots = await patient.get(`/api/availability?date=${"2030-03-06"}&serviceId=${ctx.clinic.short.id}`);
        expect(slots.body.data.slots.map((s) => s.time)).toEqual(["09:00", "10:00", "14:00", "15:00", "16:00", "17:00"]);
        const booked = await api(ctx.app, ctx.patient.cookie).post("/api/appointments", {
          serviceId: ctx.clinic.short.id,
          professionalId: ctx.clinic.professional.id,
          startsAt: at("2030-03-06", "14:00").toISOString(),
        });
        expect(booked.body.data.appointment.endsAt).toBe(at("2030-03-06", "16:00").toISOString());
      });

      it("a lista de procedimentos do painel de agenda continua sem preco", async () => {
        await patch(ctx.clinic.short.id, { priceCents: 98765 });
        const res = await ctx.asReception.get("/api/admin/services");
        expect(JSON.stringify(res.body)).not.toContain("98765");
        expect([...allKeys(res.body)].filter((key) => MONEY_KEY.test(key))).toEqual([]);
      });
    });
  });

  describe("horario de atendimento", () => {
    it("GET devolve os periodos da profissional (semana, inicio e fim em HH:MM), em ordem", async () => {
      const res = await getHours();
      expect(res.status).toBe(200);
      expect(res.body.data.periods).toEqual(weekHours.sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start)));
    });

    it("404 para profissional inexistente; 422 sem professionalId ou com parametro extra", async () => {
      expect((await getHours(ctx.asOwner, GHOST)).status).toBe(404);
      expect((await ctx.asOwner.get(`${SET}/working-hours`)).status).toBe(422);
      expect((await ctx.asOwner.get(`${SET}/working-hours?professionalId=${ctx.clinic.professional.id}&x=1`)).status).toBe(422);
    });

    it("PUT troca a semana INTEIRA e devolve os periodos novos, em ordem", async () => {
      const res = await putHours([
        { weekday: 2, start: "13:00", end: "17:00" },
        { weekday: 1, start: "08:00", end: "12:00" },
        { weekday: 1, start: "12:00", end: "15:30" }, // colado no anterior: aceito
      ]);

      expect(res.status).toBe(200);
      expect(res.body.data.periods).toEqual([
        { weekday: 1, start: "08:00", end: "12:00" },
        { weekday: 1, start: "12:00", end: "15:30" },
        { weekday: 2, start: "13:00", end: "17:00" },
      ]);
      expect(res.body.data.appointmentsOutsideHours).toEqual([]);
      expect((await getHours()).body.data.periods).toEqual(res.body.data.periods);
      expect(await prisma.workingHours.count()).toBe(3);
    });

    it("aceita 24:00 como fim do dia e lista vazia (sem expediente)", async () => {
      expect((await putHours([{ weekday: 0, start: "20:00", end: "24:00" }])).body.data.periods).toEqual([{ weekday: 0, start: "20:00", end: "24:00" }]);
      expect((await putHours([])).body.data.periods).toEqual([]);
      expect(await prisma.workingHours.count()).toBe(0);
    });

    it("422: sobreposicao no mesmo dia, inicio depois do fim, fora do passo de 15, dia ou hora invalidos, campo extra; nada muda", async () => {
      const bad = [
        [{ weekday: 1, start: "09:00", end: "12:00" }, { weekday: 1, start: "11:00", end: "14:00" }],
        [{ weekday: 1, start: "12:00", end: "09:00" }],
        [{ weekday: 1, start: "09:00", end: "09:00" }],
        [{ weekday: 1, start: "09:10", end: "12:00" }],
        [{ weekday: 7, start: "09:00", end: "12:00" }],
        [{ weekday: -1, start: "09:00", end: "12:00" }],
        [{ weekday: 1, start: "24:00", end: "24:00" }],
        [{ weekday: 1, start: "9:00", end: "12:00" }],
        [{ weekday: 1, start: "09:00", end: "25:00" }],
        [{ weekday: 1, start: "09:00", end: "12:00", note: "x" }],
        [{ start: "09:00", end: "12:00" }],
      ];
      for (const periods of bad) {
        const res = await putHours(periods);
        expect(res.status, JSON.stringify(periods)).toBe(422);
        expect(res.body.error.details.every((d) => "field" in d && "message" in d)).toBe(true);
      }
      expect((await ctx.asOwner.put(`${SET}/working-hours`, { professionalId: ctx.clinic.professional.id })).status).toBe(422);
      expect((await ctx.asOwner.put(`${SET}/working-hours`, { professionalId: ctx.clinic.professional.id, periods: [], extra: 1 })).status).toBe(422);
      expect(await prisma.workingHours.count()).toBe(weekHours.length);
    });

    it("o mesmo horario em dias diferentes pode repetir; 404 para profissional inexistente", async () => {
      expect((await putHours([{ weekday: 1, start: "09:00", end: "12:00" }, { weekday: 2, start: "09:00", end: "12:00" }])).status).toBe(200);
      expect((await putHours([{ weekday: 1, start: "09:00", end: "12:00" }], ctx.asOwner, GHOST)).status).toBe(404);
    });

    it("as consultas JA gravadas nao mudam; as futuras que deixam de caber voltam em appointmentsOutsideHours", async () => {
      const keeps = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "10:00"), status: "CONFIRMED" });
      const loses = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "15:00"), status: "REQUESTED" });
      const pending = await insertAppointment(ctx, { startsAt: at("2030-03-09", "10:00"), status: "PENDING_APPROVAL" }); // sabado
      await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "16:00"), status: "CANCELLED" }); // nao segura o horario
      await insertAppointment(ctx, { startsAt: new Date(NOW_MS - 3 * DAY), status: "COMPLETED" }); // passada
      const snapshot = JSON.stringify(await prisma.appointment.findMany({ orderBy: { id: "asc" } }));

      // Novo horario: so terca de manha e sabado nada.
      const res = await putHours([{ weekday: 2, start: "09:00", end: "12:00" }]);

      expect(res.status).toBe(200);
      expect(res.body.data.appointmentsOutsideHours.map((a) => a.id)).toEqual([loses.id, pending.id]);
      expect(res.body.data.appointmentsOutsideHours[0]).toMatchObject({ status: "REQUESTED", patient: { type: "ACCOUNT" }, allowedActions: ["confirm", "decline"] });
      expect(res.body.data.appointmentsOutsideHours.map((a) => a.id)).not.toContain(keeps.id);
      // Nada foi alterado nas consultas.
      expect(JSON.stringify(await prisma.appointment.findMany({ orderBy: { id: "asc" } }))).toBe(snapshot);
    });

    it("uma consulta que ultrapassa o fim do periodo (cabe o inicio, nao a duracao) tambem volta", async () => {
      const row = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "11:00"), status: "CONFIRMED", durationMinutes: 60 });
      const res = await putHours([{ weekday: 2, start: "09:00", end: "11:30" }]);
      expect(res.body.data.appointmentsOutsideHours.map((a) => a.id)).toEqual([row.id]);
    });

    it("o horario novo vale na disponibilidade do site", async () => {
      await putHours([{ weekday: 2, start: "10:00", end: "12:00" }]);
      const patient = api(ctx.app, ctx.patient.cookie);
      const tuesday = await patient.get(`/api/availability?date=${DAYS.tuesday}&serviceId=${ctx.clinic.short.id}`);
      expect(tuesday.body.data.slots.map((s) => s.time)).toEqual(["10:00", "11:00"]);
      const wednesday = await patient.get(`/api/availability?date=2030-03-06&serviceId=${ctx.clinic.short.id}`);
      expect(wednesday.body.data.slots).toEqual([]);
    });

    it("auditoria: so a quantidade de periodos, nunca as horas", async () => {
      await putHours([{ weekday: 1, start: "08:15", end: "11:45" }, { weekday: 2, start: "08:15", end: "11:45" }]);
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "settings.working_hours_updated" } });
      expect(audit).toMatchObject({ actorStaffId: ctx.staff.owner.id, entityId: ctx.clinic.professional.id, entityType: "professional" });
      expect(JSON.parse(audit.details)).toEqual({ periodCount: 2 });
      expect(audit.details).not.toMatch(/08:15|11:45/);
    });

    it("espera pela trava da profissional (a mesma da reserva do site) antes de trocar a semana", async () => {
      const lock = await holdProfessionalLock(ctx.clinic.professional.id);
      let pending;
      try {
        pending = putHours([{ weekday: 1, start: "09:00", end: "12:00" }]).then((res) => res);
        expect(await stillPending(pending)).toBe(true);
        expect(await prisma.workingHours.count()).toBe(weekHours.length);
      } finally {
        await lock.release();
      }
      expect((await pending).status).toBe(200);
    });
  });

  describe("dinheiro", () => {
    it("so /settings/services tem campo de valor (priceCents); a recepcao nao ve nada; o resto nao tem", async () => {
      await prisma.service.update({ where: { id: ctx.clinic.short.id }, data: { priceCents: 35000 } });

      const services = await ctx.asOwner.get(`${SET}/services`);
      expect([...allKeys(services.body)].filter((key) => MONEY_KEY.test(key))).toEqual(["priceCents"]);
      expect((await ctx.asReception.get(`${SET}/services`)).body).toEqual({ error: { code: "FORBIDDEN", message: "Sem permissão para esta ação." } });

      for (const res of [await getHours(), await putHours(weekHours), await patch(ctx.clinic.short.id, { active: true })]) {
        const keys = [...allKeys(res.body)].filter((key) => MONEY_KEY.test(key));
        expect(keys.every((key) => key === "priceCents")).toBe(true);
      }
      const hours = await getHours();
      expect([...allKeys(hours.body)].filter((key) => MONEY_KEY.test(key))).toEqual([]);
    });
  });
});
