import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { DAYS, DAY, at, holdProfessionalLock, insertAppointment, insertGuest, setupAgenda, stillPending } from "../../../test/agenda.js";
import { api } from "../../../test/scheduling.js";

const POST = "/api/admin/appointments";

describe("consulta registrada por fora (POST /api/admin/appointments)", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAgenda();
  });

  const body = (overrides = {}) => ({
    serviceId: ctx.clinic.short.id,
    professionalId: ctx.clinic.professional.id,
    date: DAYS.tuesday,
    time: "09:00",
    guestName: "Paciente Avulso",
    guestPhone: "(83) 98808-1231",
    ...overrides,
  });
  const offsiteRows = () => prisma.appointment.findMany({ where: { source: "OFFSITE" } });

  describe("sucesso", () => {
    it("proprietaria: 201 CONFIRMED, paciente avulso, hora local convertida, duracao do procedimento", async () => {
      const res = await ctx.asOwner.post(POST, body());

      expect(res.status).toBe(201);
      expect(res.body.data.appointment).toMatchObject({
        status: "CONFIRMED",
        source: "OFFSITE",
        startsAt: "2030-03-05T12:00:00.000Z",
        endsAt: "2030-03-05T13:00:00.000Z",
        patient: { type: "GUEST", name: "Paciente Avulso", phone: "+5583988081231" },
        createdBy: { id: ctx.staff.owner.id, name: "Brunna Teste" },
        service: { id: ctx.clinic.short.id },
      });
      const [row] = await offsiteRows();
      expect(row).toMatchObject({
        patientId: null,
        guestName: "Paciente Avulso",
        guestPhone: "+5583988081231",
        status: "CONFIRMED",
        createdByStaffId: ctx.staff.owner.id,
        anonymizedAt: null,
      });
    });

    it("recepcao: 201 PENDING_APPROVAL (aguarda a proprietaria), com a pessoa que registrou", async () => {
      const res = await ctx.asReception.post(POST, body());

      expect(res.status).toBe(201);
      expect(res.body.data.appointment).toMatchObject({
        status: "PENDING_APPROVAL",
        createdBy: { id: ctx.staff.reception.id },
        allowedActions: ["withdraw"],
      });
    });

    it("aceita hora em multiplo de 15 min e usa a duracao do procedimento (120 min)", async () => {
      const res = await ctx.asOwner.post(POST, body({ serviceId: ctx.clinic.long.id, time: "14:15" }));
      expect(res.status).toBe(201);
      expect(res.body.data.appointment.startsAt).toBe("2030-03-05T17:15:00.000Z");
      expect(res.body.data.appointment.endsAt).toBe("2030-03-05T19:15:00.000Z");
    });

    it("nome com espacos nas pontas e acentos; o telefone sai normalizado em E.164", async () => {
      await ctx.asOwner.post(POST, body({ guestName: "  José Ânglo  ", guestPhone: "83988081231" }));
      const [row] = await offsiteRows();
      expect(row).toMatchObject({ guestName: "José Ânglo", guestPhone: "+5583988081231" });
    });

    it("grava a auditoria so com o fato, sem nome nem telefone", async () => {
      const res = await ctx.asReception.post(POST, body());
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "appointment.offsite_created" } });

      expect(audit).toMatchObject({ actorStaffId: ctx.staff.reception.id, entityId: res.body.data.appointment.id, ip: null });
      expect(JSON.parse(audit.details)).toEqual({ to: "PENDING_APPROVAL", source: "OFFSITE", outsideHours: false });
      expect(audit.details).not.toMatch(/Avulso|8808/);
    });

    it("sem a antecedencia minima do site: aceita um horario de agora e de dias atras (ate 60)", async () => {
      expect((await ctx.asOwner.post(POST, body({ date: DAYS.monday, time: "09:00" }))).status).toBe(201);
      expect((await ctx.asReception.post(POST, body({ date: "2030-02-20", time: "09:00" }))).status).toBe(201);
    });

    it("o horario registrado some da disponibilidade do site e o paciente nao reserva por cima (409)", async () => {
      await ctx.asReception.post(POST, body({ time: "09:00" })); // PENDING_APPROVAL segura o horario
      const patient = api(ctx.app, ctx.patient.cookie);

      const slots = await patient.get(`/api/availability?date=${DAYS.tuesday}&serviceId=${ctx.clinic.short.id}`);
      expect(slots.body.data.slots.find((s) => s.time === "09:00").available).toBe(false);

      const booking = await patient.post("/api/appointments", {
        serviceId: ctx.clinic.short.id,
        professionalId: ctx.clinic.professional.id,
        startsAt: at(DAYS.tuesday, "09:00").toISOString(),
      });
      expect(booking.status).toBe(409);
      expect(booking.body.error.code).toBe("SLOT_UNAVAILABLE");
    });
  });

  describe("expediente e outsideHours", () => {
    it("precisa caber num periodo de atendimento: 409 para os dois perfis", async () => {
      for (const [who, time] of [
        [ctx.asOwner, "11:30"], // atravessa o almoco
        [ctx.asReception, "18:30"], // passa do fim
        [ctx.asOwner, "08:00"], // antes de abrir
      ]) {
        const res = await who.post(POST, body({ time }));
        expect(res.status, time).toBe(409);
        expect(res.body.error.code).toBe("SLOT_UNAVAILABLE");
        expect(res.body.error.message).toBe("Este horário está fora do horário de atendimento.");
      }
      expect(await offsiteRows()).toHaveLength(0);
    });

    it("so a proprietaria registra fora do horario (outsideHours: true), ate no domingo", async () => {
      const sunday = await ctx.asOwner.post(POST, body({ date: DAYS.sunday, time: "10:00", outsideHours: true }));
      expect(sunday.status).toBe(201);
      expect(sunday.body.data.appointment.status).toBe("CONFIRMED");
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "appointment.offsite_created" } });
      expect(JSON.parse(audit.details).outsideHours).toBe(true);

      // Sem a marca, o mesmo horario e recusado.
      expect((await ctx.asOwner.post(POST, body({ date: DAYS.sunday, time: "12:00" }))).status).toBe(409);
    });

    it("a recepcao que envia outsideHours (true ou false) recebe 422, e nada e gravado", async () => {
      for (const outsideHours of [true, false]) {
        const res = await ctx.asReception.post(POST, body({ date: DAYS.sunday, time: "10:00", outsideHours }));
        expect(res.status).toBe(422);
        expect(res.body.error.details).toEqual([expect.objectContaining({ field: "outsideHours" })]);
      }
      expect(await offsiteRows()).toHaveLength(0);
    });

    it("bloqueio vale para os dois perfis, mesmo com outsideHours", async () => {
      await prisma.scheduleBlock.create({
        data: { professionalId: ctx.clinic.professional.id, startsAt: at(DAYS.tuesday, "09:00"), endsAt: at(DAYS.tuesday, "10:00") },
      });
      for (const [who, extra] of [[ctx.asOwner, {}], [ctx.asOwner, { outsideHours: true }], [ctx.asReception, {}]]) {
        const res = await who.post(POST, body(extra));
        expect(res.status).toBe(409);
        expect(res.body.error.message).toBe("Há um bloqueio neste horário.");
      }
      // Apagar o bloqueio libera.
      await prisma.scheduleBlock.deleteMany();
      expect((await ctx.asOwner.post(POST, body())).status).toBe(201);
    });
  });

  describe("conflito de horario", () => {
    const at10 = () => ({ time: "10:00" });

    it("pedido, aguardando aprovacao, confirmada e realizada ocupam o horario (409)", async () => {
      for (const status of ["REQUESTED", "PENDING_APPROVAL", "CONFIRMED", "COMPLETED"]) {
        await prisma.appointment.deleteMany();
        await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "10:00"), status });
        const res = await ctx.asOwner.post(POST, body(at10()));
        expect(res.status, status).toBe(409);
        expect(res.body.error.code).toBe("SLOT_UNAVAILABLE");
        expect(res.body.error.message).toBe("Já existe uma consulta neste horário.");
      }
    });

    it("falta, cancelada e recusada NAO impedem (ela pode ter atendido outra pessoa)", async () => {
      for (const status of ["NO_SHOW", "CANCELLED", "DECLINED"]) {
        await prisma.appointment.deleteMany();
        await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "10:00"), status });
        expect((await ctx.asOwner.post(POST, body(at10()))).status, status).toBe(201);
      }
    });

    it("sobreposicao parcial conta; consultas coladas nao; a duracao do procedimento e considerada", async () => {
      await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "10:00"), status: "CONFIRMED" });
      expect((await ctx.asOwner.post(POST, body({ time: "09:30" }))).status).toBe(409); // 09:30-10:30
      expect((await ctx.asOwner.post(POST, body({ time: "10:45" }))).status).toBe(409); // 10:45 esta dentro de 10:00-11:00
      expect((await ctx.asOwner.post(POST, body({ time: "09:00" }))).status).toBe(201); // 09:00-10:00, cola
      expect((await ctx.asOwner.post(POST, body({ time: "11:00" }))).status).toBe(201); // cola no fim
      // 2 h as 14:00, com uma consulta confirmada as 15:00.
      await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "15:00"), status: "CONFIRMED" });
      expect((await ctx.asOwner.post(POST, body({ serviceId: ctx.clinic.long.id, time: "14:00" }))).status).toBe(409);
    });

    it("repetir o mesmo envio da 409 (o horario ja e dela) e o painel recarrega", async () => {
      expect((await ctx.asOwner.post(POST, body())).status).toBe(201);
      expect((await ctx.asOwner.post(POST, body())).status).toBe(409);
      expect(await offsiteRows()).toHaveLength(1);
    });

    it("o registro espera pela trava da profissional (a mesma da reserva do site) antes de reler a agenda", async () => {
      const lock = await holdProfessionalLock(ctx.clinic.professional.id);
      let pending;
      try {
        pending = ctx.asOwner.post(POST, body()).then((res) => res);
        expect(await stillPending(pending)).toBe(true);
        expect(await offsiteRows()).toHaveLength(0);
      } finally {
        await lock.release();
      }
      expect((await pending).status).toBe(201);
    });

    it("dois registros por fora no mesmo horario ao mesmo tempo: um vence", async () => {
      const results = await Promise.all([ctx.asOwner.post(POST, body()), ctx.asOtherReception.post(POST, body())]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(await offsiteRows()).toHaveLength(1);
    });

    it("registro por fora e pedido do site no mesmo horario ao mesmo tempo: um vence", async () => {
      const patient = api(ctx.app, ctx.patient.cookie);
      const [offsite, site] = await Promise.all([
        ctx.asOwner.post(POST, body()),
        patient.post("/api/appointments", {
          serviceId: ctx.clinic.short.id,
          professionalId: ctx.clinic.professional.id,
          startsAt: at(DAYS.tuesday, "09:00").toISOString(),
        }),
      ]);
      expect([offsite.status, site.status].sort()).toEqual([201, 409]);
      expect(await prisma.appointment.count()).toBe(1);
    });
  });

  describe("janela (D6)", () => {
    it("de 60 dias atras a 180 a frente, para os dois perfis (hoje = 2030-03-04)", async () => {
      // 60 dias atras = 2030-01-03 (quinta); 180 a frente = 2030-08-31 (sabado).
      expect((await ctx.asOwner.post(POST, body({ date: "2030-01-03" }))).status).toBe(201);
      expect((await ctx.asOwner.post(POST, body({ date: "2030-08-31" }))).status).toBe(201);
      for (const date of ["2030-01-02", "2030-09-01"]) {
        for (const who of [ctx.asOwner, ctx.asReception]) {
          const res = await who.post(POST, body({ date }));
          expect(res.status, date).toBe(422);
          expect(res.body.error.details).toEqual([expect.objectContaining({ field: "date" })]);
        }
      }
    });
  });

  describe("limites da recepcao (D23)", () => {
    it("o 21o registro pendente da mesma pessoa: 409 PENDING_LIMIT; os de outra pessoa nao contam", async () => {
      const base = at(DAYS.tuesday, "09:00").getTime();
      await prisma.appointment.createMany({
        data: Array.from({ length: 20 }, (_, i) => ({
          patientId: null,
          guestName: "Avulso",
          guestPhone: "+5583988081231",
          source: "OFFSITE",
          professionalId: ctx.clinic.professional.id,
          serviceId: ctx.clinic.short.id,
          startsAt: new Date(base + (30 + i) * DAY),
          endsAt: new Date(base + (30 + i) * DAY + 3600000),
          status: "PENDING_APPROVAL",
          createdByStaffId: ctx.staff.reception.id,
        })),
      });

      const blocked = await ctx.asReception.post(POST, body());
      expect(blocked.status).toBe(409);
      expect(blocked.body.error.code).toBe("PENDING_LIMIT");
      expect(await offsiteRows()).toHaveLength(20);

      // Outra pessoa da recepcao e a proprietaria seguem podendo.
      expect((await ctx.asOtherReception.post(POST, body())).status).toBe(201);
      expect((await ctx.asOwner.post(POST, body({ time: "10:00" }))).status).toBe(201);

      // Quando a proprietaria aprova um, abre uma vaga.
      const [first] = await prisma.appointment.findMany({ where: { createdByStaffId: ctx.staff.reception.id } });
      await ctx.asOwner.post(`/api/admin/appointments/${first.id}/approve`);
      expect((await ctx.asReception.post(POST, body({ time: "14:00" }))).status).toBe(201);
    });

    it("so os registros PENDENTES contam: aprovados, retirados e recusados liberam a cota", async () => {
      for (const status of ["CONFIRMED", "CANCELLED", "DECLINED"]) {
        await insertGuest(ctx, {
          startsAt: new Date(at(DAYS.tuesday, "09:00").getTime() + 40 * DAY),
          status,
          createdByStaffId: ctx.staff.reception.id,
        });
      }
      expect((await ctx.asReception.post(POST, body())).status).toBe(201);
    });

    it("10 registros por hora por pessoa (429); recusas por conflito nao gastam a cota; a proprietaria nao tem esse limite", async () => {
      const limited = await setupAgenda({ limits: { offsiteCreate: { limit: 2 } } });
      const send = (who, time) =>
        who.post(POST, {
          serviceId: limited.clinic.short.id,
          professionalId: limited.clinic.professional.id,
          date: DAYS.tuesday,
          time,
          guestName: "Avulso",
          guestPhone: "83988081231",
        });

      expect((await send(limited.asReception, "09:00")).status).toBe(201);
      // Conflito (409): nao conta.
      expect((await send(limited.asReception, "09:00")).status).toBe(409);
      expect((await send(limited.asReception, "10:00")).status).toBe(201);
      const blocked = await send(limited.asReception, "14:00");
      expect(blocked.status).toBe(429);
      expect(blocked.body.error.code).toBe("TOO_MANY_REQUESTS");
      expect(blocked.headers["retry-after"]).toBeDefined();

      // Outra pessoa e a proprietaria seguem.
      expect((await send(limited.asOtherReception, "14:00")).status).toBe(201);
      for (const time of ["15:00", "16:00", "17:00"]) {
        expect((await send(limited.asOwner, time)).status, time).toBe(201);
      }
    });
  });

  describe("entrada (422 e 404)", () => {
    const invalid = {
      "nome vazio": { guestName: "   " },
      "nome com mais de 100 caracteres": { guestName: "a".repeat(101) },
      "nome com quebra de linha": { guestName: "Maria\nSouza" },
      "nome com caractere de controle": { guestName: "Maria\u0007" },
      "nome com NUL": { guestName: "Maria\u0000" },
      "telefone invalido": { guestPhone: "123" },
      "telefone fora do Brasil": { guestPhone: "+1 202 555 0100" },
      "hora fora do passo de 15 min": { time: "09:10" },
      "hora sem zero": { time: "9:00" },
      "hora 24:00": { time: "24:00" },
      "data impossivel": { date: "2030-02-30" },
      "data fora do formato": { date: "05/03/2030" },
      "id de procedimento malformado": { serviceId: "nao-e-uuid" },
      "outsideHours que nao e booleano": { outsideHours: "sim" },
      "campo status": { status: "CONFIRMED" },
      "campo patientId": { patientId: "00000000-0000-4000-8000-000000000000" },
      "campo createdByStaffId": { createdByStaffId: "00000000-0000-4000-8000-000000000000" },
      "campo source": { source: "SITE" },
      valor: { amountCents: 15000 },
      "campo clinico livre": { notes: "dor" },
    };

    for (const [label, change] of Object.entries(invalid)) {
      it(`422: ${label}`, async () => {
        const res = await ctx.asOwner.post(POST, body(change));
        expect(res.status).toBe(422);
        expect(res.body.error.code).toBe("VALIDATION_ERROR");
        expect(res.body.error.details.every((d) => "field" in d && "message" in d)).toBe(true);
        expect(await offsiteRows()).toHaveLength(0);
      });
    }

    it("422 quando falta campo obrigatorio", async () => {
      for (const field of ["serviceId", "professionalId", "date", "time", "guestName", "guestPhone"]) {
        const { [field]: _omitted, ...rest } = body();
        expect((await ctx.asOwner.post(POST, rest)).status, field).toBe(422);
      }
    });

    it("404 para procedimento ou profissional inexistentes ou inativos", async () => {
      const ghost = "00000000-0000-4000-8000-000000000000";
      expect((await ctx.asOwner.post(POST, body({ serviceId: ghost }))).status).toBe(404);
      expect((await ctx.asOwner.post(POST, body({ professionalId: ghost }))).status).toBe(404);
      await prisma.service.update({ where: { id: ctx.clinic.short.id }, data: { active: false } });
      expect((await ctx.asOwner.post(POST, body())).status).toBe(404);
    });

    it("401 sem sessao", async () => {
      expect((await ctx.anonymous.post(POST, body())).status).toBe(401);
    });
  });

  describe("privacidade", () => {
    it("o paciente avulso nunca aparece para um paciente, e a resposta do painel nao traz e-mail nem valor", async () => {
      const res = await ctx.asReception.post(POST, body());
      expect(JSON.stringify(res.body)).not.toMatch(/@example\.com|price|amount|cents/i);

      const patient = api(ctx.app, ctx.patient.cookie);
      const upcoming = await patient.get("/api/appointments?scope=upcoming");
      expect(upcoming.body.data.appointments).toEqual([]);
    });
  });
});
