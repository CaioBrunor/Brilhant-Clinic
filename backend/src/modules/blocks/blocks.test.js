import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { DAYS, DAY, at, holdProfessionalLock, insertAppointment, insertGuest, setupAgenda, stillPending } from "../../../test/agenda.js";
import { api } from "../../../test/scheduling.js";

const BLOCKS = "/api/admin/blocks";

describe("bloqueios de agenda (/api/admin/blocks)", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAgenda();
  });

  const body = (overrides = {}) => ({
    professionalId: ctx.clinic.professional.id,
    fromDate: DAYS.tuesday,
    toDate: DAYS.tuesday,
    ...overrides,
  });
  const blockRows = () => prisma.scheduleBlock.findMany({ orderBy: { startsAt: "asc" } });

  describe("POST /blocks", () => {
    it("dia inteiro: de 00:00 do primeiro dia a 00:00 do dia seguinte ao ultimo (toDate inclusive)", async () => {
      const res = await ctx.asOwner.post(BLOCKS, body({ fromDate: DAYS.tuesday, toDate: "2030-03-07" }));

      expect(res.status).toBe(201);
      expect(res.body.data.block).toEqual({
        id: expect.any(String),
        professionalId: ctx.clinic.professional.id,
        startsAt: "2030-03-05T03:00:00.000Z", // 00:00 de Fortaleza
        endsAt: "2030-03-08T03:00:00.000Z", // 00:00 do dia 08
        allDay: true,
        reason: null,
        createdAt: ctx.clock().toISOString(),
      });
      expect(res.body.data.conflicts).toEqual([]);
      const [row] = await blockRows();
      expect(row.createdByStaffId).toBe(ctx.staff.owner.id);
    });

    it("um unico dia inteiro (fromDate igual a toDate)", async () => {
      const res = await ctx.asReception.post(BLOCKS, body());
      expect(res.body.data.block).toMatchObject({
        startsAt: "2030-03-05T03:00:00.000Z",
        endsAt: "2030-03-06T03:00:00.000Z",
        allDay: true,
      });
    });

    it("com horas: o periodo no mesmo dia, em horario local, multiplos de 15 min", async () => {
      const res = await ctx.asOwner.post(BLOCKS, body({ startTime: "09:30", endTime: "11:15", reason: "  Curso  " }));

      expect(res.status).toBe(201);
      expect(res.body.data.block).toMatchObject({
        startsAt: "2030-03-05T12:30:00.000Z",
        endsAt: "2030-03-05T14:15:00.000Z",
        allDay: false,
        reason: "Curso",
      });
    });

    it("ate 31 dias (32 da 422)", async () => {
      expect((await ctx.asOwner.post(BLOCKS, body({ fromDate: "2030-04-01", toDate: "2030-05-01" }))).status).toBe(201);
      expect((await ctx.asOwner.post(BLOCKS, body({ fromDate: "2030-04-01", toDate: "2030-05-02" }))).status).toBe(422);
    });

    it("motivo vazio vira nulo; o motivo e interno e nunca entra na auditoria", async () => {
      await ctx.asOwner.post(BLOCKS, body({ reason: "   " }));
      expect((await blockRows())[0].reason).toBeNull();

      await ctx.asOwner.post(BLOCKS, body({ fromDate: "2030-03-06", toDate: "2030-03-06", reason: "Consulta medica da Brunna" }));
      const audits = await prisma.auditLog.findMany({ where: { action: "block.created" } });
      expect(audits).toHaveLength(2);
      expect(JSON.stringify(audits)).not.toMatch(/medica|Brunna/);
      expect(JSON.parse(audits[0].details)).toEqual({ allDay: true, conflicts: 0 });
    });

    it("422: datas, horas, motivo e campos fora do contrato", async () => {
      const invalid = [
        { fromDate: "2030-02-30" },
        { toDate: "05/03/2030" },
        { fromDate: "2030-03-06", toDate: DAYS.tuesday }, // fim antes do inicio
        { startTime: "09:00" }, // so uma das horas
        { endTime: "10:00" },
        { startTime: "10:00", endTime: "09:00" },
        { startTime: "09:00", endTime: "09:00" },
        { startTime: "09:10", endTime: "10:00" }, // fora do passo de 15 min
        { startTime: "09:00", endTime: "10:00", toDate: "2030-03-06" }, // horas valem para um dia so
        { reason: "a".repeat(201) },
        { reason: "linha 1\nlinha 2" },
        { professionalId: "nao-e-uuid" },
        { createdByStaffId: ctx.staff.owner.id },
        { status: "OK" },
      ];
      for (const change of invalid) {
        const res = await ctx.asOwner.post(BLOCKS, body(change));
        expect(res.status, JSON.stringify(change)).toBe(422);
        expect(res.body.error.details.every((d) => "field" in d && "message" in d)).toBe(true);
      }
      expect(await blockRows()).toHaveLength(0);
    });

    it("404 para profissional inexistente; 401 sem sessao", async () => {
      expect((await ctx.asOwner.post(BLOCKS, body({ professionalId: "00000000-0000-4000-8000-000000000000" }))).status).toBe(404);
      expect((await ctx.anonymous.post(BLOCKS, body())).status).toBe(401);
    });

    it("grava a auditoria do bloqueio criado", async () => {
      const res = await ctx.asReception.post(BLOCKS, body());
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "block.created" } });
      expect(audit).toMatchObject({ actorStaffId: ctx.staff.reception.id, entityType: "schedule_block", entityId: res.body.data.block.id });
    });
  });

  describe("consultas dentro do periodo (conflicts)", () => {
    it("bloquear NAO cancela: cria o bloqueio e lista as que seguram o horario", async () => {
      const requested = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "09:00") });
      const pending = await insertGuest(ctx, { startsAt: at(DAYS.tuesday, "10:00"), status: "PENDING_APPROVAL", createdByStaffId: ctx.staff.reception.id });
      const confirmed = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "15:00"), status: "CONFIRMED" });
      await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "16:00"), status: "CANCELLED" });
      await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "17:00"), status: "COMPLETED" });
      await insertAppointment(ctx, { startsAt: at("2030-03-06", "09:00") }); // outro dia

      const res = await ctx.asOwner.post(BLOCKS, body());

      expect(res.status).toBe(201);
      expect(res.body.data.conflicts.map((a) => a.id)).toEqual([requested.id, pending.id, confirmed.id]);
      expect(res.body.data.conflicts[1]).toMatchObject({ patient: { type: "GUEST" }, allowedActions: ["approve", "reject"] });
      expect(await prisma.appointment.count({ where: { status: { in: ["REQUESTED", "PENDING_APPROVAL", "CONFIRMED"] } } })).toBe(4);
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "block.created" } });
      expect(JSON.parse(audit.details)).toEqual({ allDay: true, conflicts: 3 });
    });

    it("bloqueio com horas lista so o que toca o periodo (sobreposicao pela duracao)", async () => {
      const inside = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "09:30") });
      await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "10:00") }); // cola no fim: fora
      const touching = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "08:30") }); // 08:30-09:30 toca

      const res = await ctx.asOwner.post(BLOCKS, body({ startTime: "09:00", endTime: "10:00" }));

      expect(res.body.data.conflicts.map((a) => a.id).sort()).toEqual([inside.id, touching.id].sort());
    });

    it("para a recepcao, so as consultas da janela dela (60/180 dias)", async () => {
      const far = await insertAppointment(ctx, { startsAt: new Date(at(DAYS.monday, "09:00").getTime() + 200 * DAY) });
      const farDate = "2030-09-20";
      const date = new Date(at(farDate, "09:00").getTime());
      await prisma.appointment.update({ where: { id: far.id }, data: { startsAt: date, endsAt: new Date(date.getTime() + 3600000) } });

      const reception = await ctx.asReception.post(BLOCKS, body({ fromDate: farDate, toDate: farDate }));
      expect(reception.status).toBe(201);
      expect(reception.body.data.conflicts).toEqual([]);

      const owner = await ctx.asOwner.post(BLOCKS, body({ fromDate: farDate, toDate: farDate }));
      expect(owner.body.data.conflicts.map((a) => a.id)).toEqual([far.id]);
    });
  });

  it("criar o bloqueio espera pela trava da profissional: a reserva concorrente ou ve o bloqueio, ou aparece em conflicts", async () => {
    const lock = await holdProfessionalLock(ctx.clinic.professional.id);
    let pending;
    try {
      pending = ctx.asOwner.post(BLOCKS, body()).then((res) => res);
      expect(await stillPending(pending)).toBe(true);
      expect(await blockRows()).toHaveLength(0);
    } finally {
      await lock.release();
    }
    expect((await pending).status).toBe(201);
  });

  describe("efeito na agenda do site", () => {
    it("o horario bloqueado deixa de ser oferecido, a reserva recebe 409 e apagar devolve o horario", async () => {
      const patient = api(ctx.app, ctx.patient.cookie);
      const available = async () =>
        (await patient.get(`/api/availability?date=${DAYS.tuesday}&serviceId=${ctx.clinic.short.id}`)).body.data.slots.find((s) => s.time === "09:00").available;
      const book = () =>
        patient.post("/api/appointments", {
          serviceId: ctx.clinic.short.id,
          professionalId: ctx.clinic.professional.id,
          startsAt: at(DAYS.tuesday, "09:00").toISOString(),
        });
      expect(await available()).toBe(true);

      const created = await ctx.asReception.post(BLOCKS, body({ startTime: "09:00", endTime: "10:00" }));
      expect(await available()).toBe(false);
      const refused = await book();
      expect(refused.status).toBe(409);
      expect(refused.body.error.code).toBe("SLOT_UNAVAILABLE");

      expect((await ctx.asOwner.delete(`${BLOCKS}/${created.body.data.block.id}`)).status).toBe(204);
      expect(await available()).toBe(true);
      expect((await book()).status).toBe(201);
    });

    it("dia inteiro bloqueado: nenhum horario do dia", async () => {
      await ctx.asOwner.post(BLOCKS, body());
      const patient = api(ctx.app, ctx.patient.cookie);
      const res = await patient.get(`/api/availability?date=${DAYS.tuesday}&serviceId=${ctx.clinic.short.id}`);
      expect(res.body.data.slots.every((s) => s.available === false)).toBe(true);
    });
  });

  describe("DELETE /blocks/:id", () => {
    it("204 para a proprietaria e para a recepcao; o bloqueio some", async () => {
      for (const who of [ctx.asOwner, ctx.asReception]) {
        const created = await ctx.asOwner.post(BLOCKS, body());
        expect((await who.delete(`${BLOCKS}/${created.body.data.block.id}`)).status).toBe(204);
      }
      expect(await blockRows()).toHaveLength(0);
    });

    it("404 se nao existe (inclusive apagar duas vezes); 422 se o id e malformado; 401 sem sessao", async () => {
      const created = await ctx.asOwner.post(BLOCKS, body());
      const id = created.body.data.block.id;
      expect((await ctx.anonymous.delete(`${BLOCKS}/${id}`)).status).toBe(401);
      expect((await ctx.asOwner.delete(`${BLOCKS}/${id}`)).status).toBe(204);
      expect((await ctx.asOwner.delete(`${BLOCKS}/${id}`)).status).toBe(404);
      expect((await ctx.asOwner.delete(`${BLOCKS}/nao-e-uuid`)).status).toBe(422);
    });

    it("a recepcao apagando bloqueio da PROPRIETARIA grava blockCreatedByRole: OWNER na auditoria", async () => {
      const created = await ctx.asOwner.post(BLOCKS, body({ reason: "Viagem" }));
      await ctx.asReception.delete(`${BLOCKS}/${created.body.data.block.id}`);

      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "block.deleted" } });
      expect(audit).toMatchObject({ actorStaffId: ctx.staff.reception.id, entityId: created.body.data.block.id });
      expect(JSON.parse(audit.details)).toEqual({ allDay: true, blockCreatedByRole: "OWNER" });
      expect(audit.details).not.toContain("Viagem");
    });

    it("bloqueio da recepcao apagado pela proprietaria: RECEPTION; sem autor (antigo): nulo", async () => {
      const mine = await ctx.asReception.post(BLOCKS, body());
      await ctx.asOwner.delete(`${BLOCKS}/${mine.body.data.block.id}`);
      ctx.clock.advance(1000);
      const legacy = await prisma.scheduleBlock.create({
        data: { professionalId: ctx.clinic.professional.id, startsAt: at(DAYS.tuesday, "09:00"), endsAt: at(DAYS.tuesday, "10:00") },
      });
      await ctx.asOwner.delete(`${BLOCKS}/${legacy.id}`);

      const roles = (await prisma.auditLog.findMany({ where: { action: "block.deleted" }, orderBy: { createdAt: "asc" } })).map(
        (row) => JSON.parse(row.details).blockCreatedByRole,
      );
      expect(roles).toEqual(["RECEPTION", null]);
    });
  });

  describe("GET /blocks", () => {
    it("lista os bloqueios que tocam o periodo (dias inclusive), por inicio, com o motivo", async () => {
      await ctx.asOwner.post(BLOCKS, body({ fromDate: DAYS.tuesday, toDate: DAYS.tuesday, reason: "Curso" }));
      await ctx.asOwner.post(BLOCKS, body({ fromDate: DAYS.monday, toDate: DAYS.monday }));
      await ctx.asOwner.post(BLOCKS, body({ fromDate: "2030-04-10", toDate: "2030-04-10" }));

      const res = await ctx.asReception.get(`${BLOCKS}?from=${DAYS.monday}&to=${DAYS.tuesday}`);

      expect(res.status).toBe(200);
      expect(res.body.data.blocks.map((b) => b.startsAt)).toEqual(["2030-03-04T03:00:00.000Z", "2030-03-05T03:00:00.000Z"]);
      expect(res.body.data.blocks[1].reason).toBe("Curso");
      expect(Object.keys(res.body.data.blocks[0]).sort()).toEqual(
        ["allDay", "createdAt", "endsAt", "id", "professionalId", "reason", "startsAt"].sort(),
      );
    });

    it("um bloqueio que comeca antes do periodo e termina dentro dele aparece", async () => {
      await ctx.asOwner.post(BLOCKS, body({ fromDate: DAYS.monday, toDate: DAYS.tuesday }));
      const res = await ctx.asOwner.get(`${BLOCKS}?from=${DAYS.tuesday}&to=${DAYS.tuesday}`);
      expect(res.body.data.blocks).toHaveLength(1);
    });

    it("ate 62 dias (63 da 422), 422 para datas invalidas e campo extra; 401 sem sessao", async () => {
      expect((await ctx.asOwner.get(`${BLOCKS}?from=2030-03-01&to=2030-05-01`)).status).toBe(200); // 62 dias
      expect((await ctx.asOwner.get(`${BLOCKS}?from=2030-03-01&to=2030-05-02`)).status).toBe(422);
      expect((await ctx.asOwner.get(`${BLOCKS}?from=2030-03-02&to=2030-03-01`)).status).toBe(422);
      expect((await ctx.asOwner.get(`${BLOCKS}?from=2030-03-01&to=2030-03-02&x=1`)).status).toBe(422);
      expect((await ctx.asOwner.get(`${BLOCKS}`)).status).toBe(422);
      expect((await ctx.anonymous.get(`${BLOCKS}?from=2030-03-01&to=2030-03-02`)).status).toBe(401);
    });
  });
});
