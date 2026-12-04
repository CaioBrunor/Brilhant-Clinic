import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { DAYS, HOUR, MONEY_KEY, allKeys, at, insertGuest, setupAgenda } from "../../../test/agenda.js";

const IND = "/api/admin/indicators";
const DAY = 24 * HOUR;

describe("indicadores do mes (GET /api/admin/indicators)", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAgenda();
  });

  // Paciente com conta e telefone proprios (a chave do paciente e o telefone).
  let counter = 0;
  async function patient(phone) {
    counter += 1;
    return prisma.user.create({
      data: { name: `Paciente ${counter}`, email: `p${counter}-${Date.now()}@example.com`, phone, passwordHash: "x".repeat(60) },
    });
  }
  const mk = (startsAt, status, extra = {}) =>
    prisma.appointment.create({
      data: {
        patientId: extra.patientId === undefined ? ctx.patient.id : extra.patientId,
        professionalId: extra.professionalId ?? ctx.clinic.professional.id,
        serviceId: ctx.clinic.short.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + HOUR),
        status,
        ...(extra.cancelledBy ? { cancelledBy: extra.cancelledBy } : {}),
        ...(extra.guest ? { guestName: "Avulso", guestPhone: extra.guest, source: "OFFSITE" } : {}),
      },
    });
  const feb = (day, time = "10:00") => at(`2030-02-${String(day).padStart(2, "0")}`, time);
  const get = async (who, month) => (await who.get(`${IND}?month=${month}`)).body.data;

  describe("acesso", () => {
    it("401 sem sessao; 200 para a proprietaria e para a recepcao, com a MESMA resposta", async () => {
      await mk(feb(5), "COMPLETED");
      expect((await ctx.anonymous.get(`${IND}?month=2030-02`)).status).toBe(401);
      const owner = await ctx.asOwner.get(`${IND}?month=2030-02`);
      const reception = await ctx.asReception.get(`${IND}?month=2030-02`);
      expect(owner.status).toBe(200);
      expect(reception.status).toBe(200);
      expect(reception.body).toEqual(owner.body);
    });

    it("formato do contrato: month, previousMonth, timeZone, current e previous", async () => {
      const data = await get(ctx.asOwner, "2030-02");
      expect(Object.keys(data).sort()).toEqual(["current", "month", "previous", "previousMonth", "timeZone"]);
      expect(data).toMatchObject({ month: "2030-02", previousMonth: "2030-01", timeZone: "America/Fortaleza" });
      expect(Object.keys(data.current).sort()).toEqual(
        ["absenteeism", "attendances", "cancellations", "nps", "returnRate", "stockTurnover"],
      );
    });

    it("422 para mes ausente, invalido ou com parametro extra", async () => {
      for (const query of ["", "month=2030-13", "month=2030-2", "month=fev", "month=2030-02&x=1"]) {
        expect((await ctx.asOwner.get(`${IND}?${query}`)).status, query).toBe(422);
      }
    });

    it("nenhuma chave de dinheiro, para nenhum perfil, mesmo com lancamentos no mes", async () => {
      const row = await mk(feb(5), "COMPLETED");
      await prisma.financeEntry.create({
        data: { kind: "INCOME", amountCents: 987654, occurredOn: new Date("2030-02-05"), appointmentId: row.id, createdByStaffId: ctx.staff.owner.id },
      });
      for (const who of [ctx.asOwner, ctx.asReception]) {
        const res = await who.get(`${IND}?month=2030-02`);
        expect([...allKeys(res.body)].filter((key) => MONEY_KEY.test(key))).toEqual([]);
        expect(JSON.stringify(res.body)).not.toMatch(/987654/);
      }
    });

    it("nao ha campo que dependa de existir lancamento (nem consultas sem valor)", async () => {
      const withEntry = await mk(feb(5), "COMPLETED");
      await mk(feb(6), "COMPLETED");
      const before = await get(ctx.asReception, "2030-02");
      await prisma.financeEntry.create({
        data: { kind: "INCOME", amountCents: 100, occurredOn: new Date("2030-02-05"), appointmentId: withEntry.id, createdByStaffId: ctx.staff.owner.id },
      });
      expect(await get(ctx.asReception, "2030-02")).toEqual(before);
    });

    it("a recepcao recebe 403 em /finance/indicators; a proprietaria, 200", async () => {
      expect((await ctx.asReception.get("/api/admin/finance/indicators?month=2030-02")).status).toBe(403);
      expect((await ctx.asOwner.get("/api/admin/finance/indicators?month=2030-02")).status).toBe(200);
    });
  });

  describe("atendimentos, faltas e cancelamentos", () => {
    it("atendimentos: so as realizadas do mes, no total e por profissional", async () => {
      const other = await prisma.professional.create({ data: { name: "Ana Segunda" } });
      await mk(feb(5), "COMPLETED");
      await mk(feb(6), "COMPLETED");
      await mk(feb(7), "COMPLETED", { professionalId: other.id });
      await mk(feb(8), "CONFIRMED");
      await mk(at("2030-03-02", "10:00"), "COMPLETED"); // outro mes

      const { current } = await get(ctx.asOwner, "2030-02");

      expect(current.attendances).toEqual({
        total: 3,
        byProfessional: [
          { professionalId: other.id, name: "Ana Segunda", count: 1 },
          { professionalId: ctx.clinic.professional.id, name: "Profissional Teste", count: 2 },
        ],
      });
    });

    it("absenteismo: faltas / (realizadas + faltas); canceladas, recusadas e pendentes ficam fora; confirmadas vencidas so informadas", async () => {
      for (const day of [5, 6, 7]) await mk(feb(day), "COMPLETED");
      await mk(feb(8), "COMPLETED");
      await mk(feb(9), "NO_SHOW");
      await mk(feb(10), "CANCELLED", { cancelledBy: "PATIENT" });
      await mk(feb(11), "DECLINED");
      await mk(feb(12), "PENDING_APPROVAL");
      await mk(feb(13), "REQUESTED");
      await mk(feb(14), "CONFIRMED"); // terminou e esta sem resultado
      await mk(feb(15), "CONFIRMED");

      const { current } = await get(ctx.asOwner, "2030-02");

      expect(current.absenteeism).toEqual({ noShow: 1, expected: 5, percent: 20, withoutOutcome: 2 });
    });

    it("consulta confirmada de hoje, que ainda nao terminou, nao conta como 'sem resultado'", async () => {
      await mk(new Date(at(DAYS.monday, "09:00").getTime() + HOUR), "CONFIRMED"); // comeca daqui a 1 h
      const { current } = await get(ctx.asOwner, "2030-03");
      expect(current.absenteeism.withoutOutcome).toBe(0);
    });

    it("sem nenhuma consulta com resultado: percent nulo", async () => {
      await mk(feb(5), "CONFIRMED");
      const { current } = await get(ctx.asOwner, "2030-02");
      expect(current.absenteeism).toMatchObject({ expected: 0, percent: null, withoutOutcome: 1 });
    });

    it("cancelamentos por quem cancelou (a recusa de pedido nao e cancelamento)", async () => {
      await mk(feb(5), "CANCELLED", { cancelledBy: "PATIENT" });
      await mk(feb(6), "CANCELLED", { cancelledBy: "PATIENT" });
      await mk(feb(7), "CANCELLED", { cancelledBy: "CLINIC" });
      await mk(feb(8), "DECLINED");

      const { current } = await get(ctx.asOwner, "2030-02");

      expect(current.cancellations).toEqual({ byPatient: 2, byClinic: 1 });
    });

    it("cancelamentos feitos pelo painel e pelo site entram pela mesma conta", async () => {
      const row = await mk(new Date(at(DAYS.monday, "09:00").getTime() + 3 * DAY), "CONFIRMED");
      await ctx.asOwner.post(`/api/admin/appointments/${row.id}/cancel`);
      const { current } = await get(ctx.asOwner, "2030-03");
      expect(current.cancellations.byClinic).toBe(1);
    });
  });

  describe("limites do mes no fuso da clinica", () => {
    it("22:00 de 30/11 em Fortaleza (01:00 UTC de 01/12) conta em novembro; 00:00 de 01/12 local, em dezembro", async () => {
      await mk(at("2029-11-30", "22:00"), "COMPLETED"); // 2029-12-01T01:00Z
      await mk(at("2029-12-01", "00:00"), "COMPLETED");
      await mk(at("2029-11-01", "00:00"), "COMPLETED");
      await mk(at("2029-10-31", "23:59"), "COMPLETED");

      const nov = (await get(ctx.asOwner, "2029-11")).current.attendances.total;
      const dec = (await get(ctx.asOwner, "2029-12")).current.attendances.total;
      const oct = (await get(ctx.asOwner, "2029-10")).current.attendances.total;

      expect([oct, nov, dec]).toEqual([1, 2, 1]);
    });
  });

  describe("mes anterior", () => {
    it("usa o mesmo calculo, e janeiro olha para dezembro do ano anterior", async () => {
      await mk(at("2029-12-10", "10:00"), "COMPLETED");
      await mk(at("2029-12-11", "10:00"), "NO_SHOW");
      await mk(at("2030-01-10", "10:00"), "COMPLETED");

      const data = await get(ctx.asOwner, "2030-01");

      expect(data.previousMonth).toBe("2029-12");
      expect(data.current.attendances.total).toBe(1);
      expect(data.previous.attendances.total).toBe(1);
      expect(data.previous.absenteeism).toMatchObject({ noShow: 1, expected: 2, percent: 50 });
    });
  });

  describe("mes vazio", () => {
    it("zeros e nulos honestos, nunca numero inventado", async () => {
      const { current } = await get(ctx.asOwner, "2030-02");
      expect(current).toEqual({
        attendances: { total: 0, byProfessional: [] },
        absenteeism: { noShow: 0, expected: 0, percent: null, withoutOutcome: 0 },
        cancellations: { byPatient: 0, byClinic: 0 },
        stockTurnover: { restocks: 0, byItem: [] },
        nps: { responses: 0, score: null, promoters: null, detractors: null },
        returnRate: { attendedPatients: 0, returningPatients: 0, percent: null },
      });
    });

    it("mes futuro tambem responde (sem dados)", async () => {
      expect((await ctx.asOwner.get(`${IND}?month=2031-01`)).status).toBe(200);
    });
  });

  describe("giro de estoque", () => {
    it("so as reposicoes do mes, por item (ordem alfabetica); 'acabou' nao conta", async () => {
      const resin = await prisma.stockItem.create({ data: { name: "Resina", createdByStaffId: ctx.staff.owner.id } });
      const gloves = await prisma.stockItem.create({ data: { name: "Luvas", createdByStaffId: ctx.staff.owner.id } });
      const event = (item, kind, when) =>
        prisma.stockEvent.create({ data: { stockItemId: item.id, kind, occurredAt: when, createdByStaffId: ctx.staff.owner.id } });
      await event(resin, "RESTOCKED", at("2030-02-03", "10:00"));
      await event(resin, "RESTOCKED", at("2030-02-20", "10:00"));
      await event(gloves, "RESTOCKED", at("2030-02-10", "10:00"));
      await event(gloves, "RAN_OUT", at("2030-02-11", "10:00"));
      await event(gloves, "RESTOCKED", at("2030-03-01", "09:00")); // outro mes

      const { current } = await get(ctx.asReception, "2030-02");

      expect(current.stockTurnover).toEqual({
        restocks: 3,
        byItem: [
          { itemId: gloves.id, name: "Luvas", restocks: 1 },
          { itemId: resin.id, name: "Resina", restocks: 2 },
        ],
      });
    });
  });

  describe("taxa de retorno (chave: telefone)", () => {
    it("pacientes atendidos no mes e quantos ja tinham sido atendidos antes", async () => {
      const returning = await patient("+5583911110001");
      const newcomer = await patient("+5583911110002");
      const both = await patient("+5583911110003");
      await mk(at("2030-01-10", "10:00"), "COMPLETED", { patientId: returning.id });
      await mk(feb(5), "COMPLETED", { patientId: returning.id });
      await mk(feb(6), "COMPLETED", { patientId: newcomer.id });
      await mk(feb(7), "COMPLETED", { patientId: newcomer.id }); // duas no mes, nenhuma antes: nova
      await mk(feb(8), "COMPLETED", { patientId: both.id });
      await mk(at("2029-06-01", "10:00"), "CANCELLED", { patientId: both.id, cancelledBy: "PATIENT" }); // nao conta como atendida

      const { current } = await get(ctx.asOwner, "2030-02");

      expect(current.returnRate).toEqual({ attendedPatients: 3, returningPatients: 1, percent: 33 });
    });

    it("a mesma pessoa com conta e como paciente avulso (mesmo telefone) e uma so", async () => {
      const account = await patient("+5583911110010");
      await mk(at("2030-01-10", "10:00"), "COMPLETED", { patientId: account.id });
      await mk(feb(5), "COMPLETED", { patientId: null, guest: "+5583911110010" });

      const { current } = await get(ctx.asOwner, "2030-02");

      expect(current.returnRate).toMatchObject({ attendedPatients: 1, returningPatients: 1, percent: 100 });
    });

    it("dois pacientes avulsos com o mesmo telefone contam como uma pessoa (limite aceito, D17)", async () => {
      await mk(feb(5), "COMPLETED", { patientId: null, guest: "+5583911110020" });
      await mk(feb(6), "COMPLETED", { patientId: null, guest: "+5583911110020" });
      await mk(feb(7), "COMPLETED", { patientId: null, guest: "+5583911110021" });
      expect((await get(ctx.asOwner, "2030-02")).current.returnRate.attendedPatients).toBe(2);
    });

    it("consulta sem telefone (dado apagado) nao entra", async () => {
      const row = await insertGuest(ctx, { startsAt: feb(5), status: "COMPLETED" });
      await prisma.appointment.update({ where: { id: row.id }, data: { guestPhone: null, guestName: null, anonymizedAt: ctx.clock() } });
      expect((await get(ctx.asOwner, "2030-02")).current.returnRate).toMatchObject({ attendedPatients: 0, percent: null });
    });

    it("so os totais: a resposta nao traz telefone nem lista de pacientes", async () => {
      const account = await patient("+5583911110030");
      await mk(feb(5), "COMPLETED", { patientId: account.id });
      const res = await ctx.asOwner.get(`${IND}?month=2030-02`);
      expect(JSON.stringify(res.body)).not.toMatch(/\+55|phone|Paciente \d/);
    });
  });

  describe("NPS", () => {
    // Cria N respostas com as notas dadas, em consultas realizadas no mes e respondidas em `answeredAt`.
    async function rate(scores, answeredAt = at("2030-02-20", "12:00")) {
      for (const [index, score] of scores.entries()) {
        const row = await mk(feb(1 + (index % 25), `${String(8 + (index % 9)).padStart(2, "0")}:00`), "COMPLETED");
        await prisma.appointmentRating.create({ data: { appointmentId: row.id, score, createdAt: answeredAt } });
      }
    }

    it("mes encerrado, 10 respostas (6 de 9-10, 2 de 0-6): 40", async () => {
      await rate([10, 10, 9, 9, 9, 10, 8, 7, 6, 0]);
      const { current } = await get(ctx.asReception, "2030-02");
      expect(current.nps).toEqual({ responses: 10, score: 40, promoters: 6, detractors: 2 });
    });

    it("com 4 respostas: so a contagem, sem nota nem promotores nem detratores", async () => {
      await rate([10, 10, 10, 10]);
      const { current } = await get(ctx.asOwner, "2030-02");
      expect(current.nps).toEqual({ responses: 4, score: null, promoters: null, detractors: null });
    });

    it("MES ABERTO: so 'N respostas ate agora', mesmo com muitas respostas", async () => {
      const march = (day, time) => at(`2030-03-0${day}`, time);
      for (let i = 0; i < 8; i += 1) {
        const row = await mk(new Date(march(1, "08:00").getTime() + i * 10 * 60000), "COMPLETED");
        await prisma.appointmentRating.create({ data: { appointmentId: row.id, score: 10, createdAt: march(3, "12:00") } });
      }
      const { current } = await get(ctx.asOwner, "2030-03");
      expect(current.nps).toEqual({ responses: 8, score: null, promoters: null, detractors: null });
    });

    it("a nota aparece quando o mes fecha (relogio no meio e depois do fim do mes)", async () => {
      // Notas de marco; o relogio esta em 04/03 (mes aberto) e depois vai para 01/04.
      for (let i = 0; i < 6; i += 1) {
        const row = await mk(new Date(at("2030-03-01", "08:00").getTime() + i * 10 * 60000), "COMPLETED");
        await prisma.appointmentRating.create({ data: { appointmentId: row.id, score: i < 5 ? 10 : 0, createdAt: at("2030-03-03", "12:00") } });
      }
      expect((await get(ctx.asOwner, "2030-03")).current.nps.score).toBeNull();

      ctx.clock.set(new Date(at("2030-04-01", "00:00").getTime() - 60000));
      // A sessao valia ate 30 min sem uso: entra de novo no relogio novo.
      await prisma.staffSession.updateMany({ data: { lastSeenAt: ctx.clock(), expiresAt: new Date(ctx.clock().getTime() + 3 * HOUR) } });
      expect((await get(ctx.asOwner, "2030-03")).current.nps.score).toBeNull();

      ctx.clock.advance(2 * 60000);
      await prisma.staffSession.updateMany({ data: { lastSeenAt: ctx.clock() } });
      expect((await get(ctx.asOwner, "2030-03")).current.nps).toEqual({ responses: 6, score: 67, promoters: 5, detractors: 1 });
    });

    it("conta pela data da RESPOSTA, nao pela da consulta", async () => {
      const row = await mk(at("2030-01-20", "10:00"), "COMPLETED");
      await prisma.appointmentRating.create({ data: { appointmentId: row.id, score: 9, createdAt: at("2030-02-02", "10:00") } });
      expect((await get(ctx.asOwner, "2030-02")).current.nps.responses).toBe(1);
      expect((await get(ctx.asOwner, "2030-01")).current.nps.responses).toBe(0);
    });

    it("a nota de consulta reaberta (que deixou de ser COMPLETED) sai da conta, mas continua guardada", async () => {
      await rate([10, 10, 10, 10, 10]);
      expect((await get(ctx.asOwner, "2030-02")).current.nps.score).toBe(100);

      const [first] = await prisma.appointment.findMany({ orderBy: { startsAt: "asc" }, take: 1 });
      await prisma.appointment.update({ where: { id: first.id }, data: { status: "CONFIRMED" } });

      expect((await get(ctx.asOwner, "2030-02")).current.nps).toEqual({ responses: 4, score: null, promoters: null, detractors: null });
      expect(await prisma.appointmentRating.count()).toBe(5);
    });

    it("nenhuma rota do painel devolve a nota de um paciente", async () => {
      const row = await mk(feb(5), "COMPLETED");
      await prisma.appointmentRating.create({ data: { appointmentId: row.id, score: 3, createdAt: at("2030-02-06", "10:00") } });
      for (const who of [ctx.asOwner, ctx.asReception]) {
        for (const path of [`/api/admin/appointments/${row.id}`, `/api/admin/appointments?from=2030-02-01&to=2030-02-28`, "/api/admin/appointments/pending"]) {
          const res = await who.get(path);
          expect(JSON.stringify(res.body), path).not.toMatch(/"score"|rating|nps/i);
        }
      }
    });
  });
});
