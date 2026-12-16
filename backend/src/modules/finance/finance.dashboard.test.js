import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { HOUR, allKeys, at, insertAppointment, insertGuest, setupAgenda } from "../../../test/agenda.js";
import { signInStaff, staffApi } from "../../../test/staff.js";

const DASHBOARD = "/api/admin/finance/dashboard";
const INDICATORS = "/api/admin/finance/indicators";
const FORBIDDEN_BODY = { error: { code: "FORBIDDEN", message: "Sem permissão para esta ação." } };

// O relogio dos testes marca segunda-feira 2030-03-04, 09:00 na clinica: marco de 2030 e o mes
// atual, fevereiro e o passado, abril e o futuro.
describe("dashboard de vendas (GET /api/admin/finance/dashboard)", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAgenda();
  });

  const entry = (kind, amountCents, occurredOn, extra = {}) =>
    prisma.financeEntry.create({
      data: {
        kind,
        amountCents,
        occurredOn: new Date(`${occurredOn}T00:00:00Z`),
        category: kind === "EXPENSE" ? "Geral" : null,
        createdByStaffId: ctx.staff.owner.id,
        ...extra,
      },
    });
  // Ganho ligado a uma consulta realizada do procedimento dado.
  async function appointmentIncome(amountCents, occurredOn, service = ctx.clinic.short, extra = {}) {
    const appointment = await insertAppointment(ctx, {
      startsAt: at(occurredOn, "10:00"),
      status: "COMPLETED",
      service,
      ...extra,
    });
    await entry("INCOME", amountCents, occurredOn, { appointmentId: appointment.id });
    return appointment;
  }
  // A sessao dura horas: para mudar o relogio de mais, a proprietaria entra de novo na data nova.
  async function ownerAt(date) {
    ctx.clock.set(date);
    return staffApi(ctx.app, await signInStaff(ctx.app, ctx.staff.owner, ctx.clock));
  }
  const get = async (query = "month=2030-02", who = ctx.asOwner) => {
    const res = await who.get(`${DASHBOARD}?${query}`);
    expect(res.status, JSON.stringify(res.body)).toBe(200);
    return res.body.data;
  };

  describe("acesso e entrada", () => {
    it("proprietaria 200 com o formato do contrato", async () => {
      const data = await get();
      expect(Object.keys(data).sort()).toEqual(
        [
          "daily",
          "expenseByCategory",
          "missingIncomeCount",
          "month",
          "months",
          "otherRevenue",
          "revenueByService",
          "throughDate",
          "totals",
        ].sort(),
      );
      expect(data.month).toBe("2030-02");
      expect(data.totals).toEqual({
        revenueCents: 0,
        expenseCents: 0,
        fixedExpenseCents: 0,
        variableExpenseCents: 0,
        profitCents: 0,
      });
      expect(data.otherRevenue).toEqual({ revenueCents: 0, count: 0 });
    });

    it("recepcao 403 sem nenhum dado, mesmo com mes invalido ou futuro; anonimo 401", async () => {
      expect((await ctx.anonymous.get(`${DASHBOARD}?month=2030-02`)).status).toBe(401);
      for (const query of ["month=2030-02", "month=lixo", "month=2030-04", "x=1", ""]) {
        const res = await ctx.asReception.get(`${DASHBOARD}?${query}`);
        expect(res.status, query).toBe(403);
        expect(res.body, query).toEqual(FORBIDDEN_BODY);
      }
    });

    it("mes invalido ou parametro extra: 422 VALIDATION_ERROR, igual ao de /finance/indicators", async () => {
      for (const query of ["month=2030-13", "month=lixo", "month=2030-2", "month=2030-02&x=1"]) {
        const res = await ctx.asOwner.get(`${DASHBOARD}?${query}`);
        const reference = await ctx.asOwner.get(`${INDICATORS}?${query}`);
        expect(res.status, query).toBe(422);
        expect(res.status, query).toBe(reference.status);
        expect(res.body.error.code, query).toBe(reference.body.error.code);
        expect(res.body.data).toBeUndefined();
      }
    });

    it("mes futuro: 422 VALIDATION_ERROR (o mes atual e o passado valem)", async () => {
      for (const month of ["2030-04", "2031-01"]) {
        const res = await ctx.asOwner.get(`${DASHBOARD}?month=${month}`);
        expect(res.status, month).toBe(422);
        expect(res.body.error.code, month).toBe("VALIDATION_ERROR");
        expect(res.body.data).toBeUndefined();
      }
      expect((await ctx.asOwner.get(`${DASHBOARD}?month=2030-03`)).status).toBe(200);
      expect((await ctx.asOwner.get(`${DASHBOARD}?month=2029-12`)).status).toBe(200);
    });

    it("sem month vale o mes atual da clinica", async () => {
      const data = await get("");
      expect(data.month).toBe("2030-03");
      expect(data.throughDate).toBe("2030-03-04");
    });

    it("o mes atual segue o fuso da clinica: 31/03 22:00 em Fortaleza ainda e marco", async () => {
      const owner = await ownerAt(at("2030-03-31", "22:00")); // 2030-04-01 01:00 UTC
      expect((await get("", owner)).month).toBe("2030-03");
    });
  });

  describe("totals", () => {
    it("bate com receita, gastos e lucro de /finance/indicators no mesmo mes", async () => {
      await appointmentIncome(400000, "2030-02-05");
      await entry("INCOME", 200000, "2030-02-10");
      await entry("EXPENSE", 150000, "2030-02-12");
      await entry("EXPENSE", 250000, "2030-02-20", { marketing: true });
      await entry("INCOME", 999999, "2030-03-01"); // outro mes
      await entry("EXPENSE", 999999, "2030-01-31");

      const dashboard = await get("month=2030-02");
      const { current } = (await ctx.asOwner.get(`${INDICATORS}?month=2030-02`)).body.data;

      expect(dashboard.totals).toEqual({
        revenueCents: 600000,
        expenseCents: 400000,
        fixedExpenseCents: 0,
        variableExpenseCents: 400000,
        profitCents: 200000,
      });
      expect(dashboard.totals).toEqual({
        revenueCents: current.revenueCents,
        expenseCents: current.expenseCents,
        fixedExpenseCents: current.fixedExpenseCents,
        variableExpenseCents: current.variableExpenseCents,
        profitCents: current.profitCents,
      });
    });

    it("lucro negativo continua igual ao de /finance/indicators", async () => {
      await entry("INCOME", 100000, "2030-02-05");
      await entry("EXPENSE", 400000, "2030-02-06");

      const dashboard = await get("month=2030-02");
      const { current } = (await ctx.asOwner.get(`${INDICATORS}?month=2030-02`)).body.data;

      expect(dashboard.totals.profitCents).toBe(-300000);
      expect(dashboard.totals.profitCents).toBe(current.profitCents);
    });

    it("limites do mes pela data local do lancamento (31/01 e 01/02; 28/02 e 01/03)", async () => {
      await entry("INCOME", 100, "2030-01-31");
      await entry("INCOME", 200, "2030-02-01");
      await entry("INCOME", 400, "2030-02-28");
      await entry("INCOME", 800, "2030-03-01");
      expect((await get("month=2030-02")).totals.revenueCents).toBe(600);
    });
  });

  describe("daily", () => {
    it("mes passado: do dia 1 ao ultimo dia, em ordem, com zeros nos dias sem lancamento", async () => {
      await entry("INCOME", 5000, "2030-02-03");
      await entry("INCOME", 700, "2030-02-03");
      await entry("EXPENSE", 1200, "2030-02-03");
      await entry("EXPENSE", 300, "2030-02-28");
      await entry("INCOME", 111, "2030-01-31"); // fora do mes
      await entry("INCOME", 222, "2030-03-01"); // fora do mes

      const data = await get("month=2030-02");

      expect(data.throughDate).toBe("2030-02-28");
      expect(data.daily).toHaveLength(28);
      expect(data.daily[0]).toEqual({ date: "2030-02-01", revenueCents: 0, expenseCents: 0 });
      expect(data.daily[2]).toEqual({ date: "2030-02-03", revenueCents: 5700, expenseCents: 1200 });
      expect(data.daily[27]).toEqual({ date: "2030-02-28", revenueCents: 0, expenseCents: 300 });
      expect(data.daily.map((day) => day.date)).toEqual(
        Array.from({ length: 28 }, (_, index) => `2030-02-${String(index + 1).padStart(2, "0")}`),
      );
      const sum = (key) => data.daily.reduce((total, day) => total + day[key], 0);
      expect(sum("revenueCents")).toBe(data.totals.revenueCents);
      expect(sum("expenseCents")).toBe(data.totals.expenseCents);
    });

    it("mes atual: vai ate hoje; lancamento de dia futuro entra em totals e nas listas, nao em daily", async () => {
      await entry("INCOME", 1000, "2030-03-02");
      await entry("INCOME", 4000, "2030-03-04"); // hoje
      await entry("INCOME", 9000, "2030-03-20"); // depois de hoje
      await entry("EXPENSE", 500, "2030-03-25", { category: "Material" });

      const data = await get("month=2030-03");

      expect(data.throughDate).toBe("2030-03-04");
      expect(data.daily.map((day) => day.date)).toEqual(["2030-03-01", "2030-03-02", "2030-03-03", "2030-03-04"]);
      expect(data.daily[3]).toEqual({ date: "2030-03-04", revenueCents: 4000, expenseCents: 0 });
      expect(data.totals).toEqual({
        revenueCents: 14000,
        expenseCents: 500,
        fixedExpenseCents: 0,
        variableExpenseCents: 500,
        profitCents: 13500,
      });
      expect(data.otherRevenue).toEqual({ revenueCents: 14000, count: 3 });
      expect(data.expenseByCategory).toEqual([
        { category: "Material", marketing: false, expenseCents: 500, fixedExpenseCents: 0, variableExpenseCents: 500, count: 1 },
      ]);
      expect(data.months.at(-1)).toEqual({ month: "2030-03", revenueCents: 14000, expenseCents: 500, profitCents: 13500 });
    });

    it("mes bissexto vai ate 29/02", async () => {
      const owner = await ownerAt(at("2032-03-10", "09:00"));
      const data = await get("month=2032-02", owner);
      expect(data.throughDate).toBe("2032-02-29");
      expect(data.daily).toHaveLength(29);
    });
  });

  describe("receita por procedimento e ganhos por fora", () => {
    it("agrupa os ganhos de consulta pelo procedimento, soma e conta, do maior ao menor", async () => {
      await appointmentIncome(30000, "2030-02-05", ctx.clinic.short);
      await appointmentIncome(20000, "2030-02-06", ctx.clinic.short);
      await appointmentIncome(80000, "2030-02-07", ctx.clinic.long);
      await appointmentIncome(99999, "2030-03-02", ctx.clinic.long); // outro mes

      const data = await get("month=2030-02");

      expect(data.revenueByService).toEqual([
        { serviceId: ctx.clinic.long.id, name: "Procedimento longo", revenueCents: 80000, count: 1 },
        { serviceId: ctx.clinic.short.id, name: "Procedimento curto", revenueCents: 50000, count: 2 },
      ]);
    });

    it("empate de receita: por nome, em pt-BR", async () => {
      await appointmentIncome(10000, "2030-02-05", ctx.clinic.long);
      await appointmentIncome(10000, "2030-02-06", ctx.clinic.short);
      const names = (await get("month=2030-02")).revenueByService.map((item) => item.name);
      expect(names).toEqual(["Procedimento curto", "Procedimento longo"]);
    });

    it("consulta sem cobranca (valor 0) nao entra na lista de procedimentos", async () => {
      await appointmentIncome(0, "2030-02-05", ctx.clinic.short);
      const data = await get("month=2030-02");
      expect(data.revenueByService).toEqual([]);
      expect(data.totals.revenueCents).toBe(0);
    });

    it("ganho de consulta avulsa (por fora, sem conta) tambem conta no procedimento", async () => {
      const guest = await insertGuest(ctx, { startsAt: at("2030-02-05", "10:00"), status: "COMPLETED" });
      await entry("INCOME", 15000, "2030-02-05", { appointmentId: guest.id });
      const data = await get("month=2030-02");
      expect(data.revenueByService).toEqual([
        { serviceId: ctx.clinic.short.id, name: "Procedimento curto", revenueCents: 15000, count: 1 },
      ]);
      expect(data.otherRevenue).toEqual({ revenueCents: 0, count: 0 });
    });

    it("ganhos sem consulta ligada vao em otherRevenue, e a soma das partes e a receita", async () => {
      await appointmentIncome(50000, "2030-02-05");
      await entry("INCOME", 12000, "2030-02-10");
      await entry("INCOME", 3000, "2030-02-11");
      await entry("EXPENSE", 7000, "2030-02-12"); // gasto nao e ganho por fora

      const data = await get("month=2030-02");

      expect(data.otherRevenue).toEqual({ revenueCents: 15000, count: 2 });
      const byService = data.revenueByService.reduce((total, item) => total + item.revenueCents, 0);
      expect(byService + data.otherRevenue.revenueCents).toBe(data.totals.revenueCents);
    });
  });

  describe("gastos por categoria", () => {
    it("agrupa por categoria e divulgacao, do maior ao menor, com categoria nula e divulgacao", async () => {
      await entry("EXPENSE", 40000, "2030-02-02", { category: "Material" });
      await entry("EXPENSE", 10000, "2030-02-09", { category: "Material" });
      await entry("EXPENSE", 90000, "2030-02-03", { category: "Anuncios", marketing: true });
      await entry("EXPENSE", 20000, "2030-02-04", { category: "Anuncios" }); // mesma categoria, sem divulgacao
      await entry("EXPENSE", 5000, "2030-02-05", { category: null });
      await entry("INCOME", 777777, "2030-02-06"); // ganho nao entra
      await entry("EXPENSE", 888888, "2030-03-02", { category: "Material" }); // outro mes

      const data = await get("month=2030-02");

      expect(data.expenseByCategory).toEqual([
        { category: "Anuncios", marketing: true, expenseCents: 90000, fixedExpenseCents: 0, variableExpenseCents: 90000, count: 1 },
        { category: "Material", marketing: false, expenseCents: 50000, fixedExpenseCents: 0, variableExpenseCents: 50000, count: 2 },
        { category: "Anuncios", marketing: false, expenseCents: 20000, fixedExpenseCents: 0, variableExpenseCents: 20000, count: 1 },
        { category: null, marketing: false, expenseCents: 5000, fixedExpenseCents: 0, variableExpenseCents: 5000, count: 1 },
      ]);
    });
  });

  describe("months", () => {
    it("seis meses terminando no pedido, em ordem, com zeros, atravessando a virada de ano", async () => {
      await entry("INCOME", 1000, "2029-09-30");
      await entry("INCOME", 2000, "2029-12-31");
      await entry("EXPENSE", 500, "2029-12-01");
      await entry("INCOME", 4000, "2030-01-01");
      await entry("EXPENSE", 6000, "2030-01-15");
      await entry("INCOME", 8000, "2030-02-28");
      await entry("INCOME", 123, "2029-08-31"); // antes da janela
      await entry("INCOME", 456, "2030-03-01"); // depois da janela

      const { months } = await get("month=2030-02");

      expect(months).toEqual([
        { month: "2029-09", revenueCents: 1000, expenseCents: 0, profitCents: 1000 },
        { month: "2029-10", revenueCents: 0, expenseCents: 0, profitCents: 0 },
        { month: "2029-11", revenueCents: 0, expenseCents: 0, profitCents: 0 },
        { month: "2029-12", revenueCents: 2000, expenseCents: 500, profitCents: 1500 },
        { month: "2030-01", revenueCents: 4000, expenseCents: 6000, profitCents: -2000 },
        { month: "2030-02", revenueCents: 8000, expenseCents: 0, profitCents: 8000 },
      ]);
    });

    it("janeiro: a janela volta ate agosto do ano anterior", async () => {
      const { months } = await get("month=2030-01");
      expect(months.map((item) => item.month)).toEqual([
        "2029-08",
        "2029-09",
        "2029-10",
        "2029-11",
        "2029-12",
        "2030-01",
      ]);
    });

    it("o ultimo mes e o do total", async () => {
      await entry("INCOME", 3000, "2030-02-10");
      await entry("EXPENSE", 1000, "2030-02-11");
      const data = await get("month=2030-02");
      // `months` so traz receita, gastos e lucro (fixo e variavel ficam em `totals`).
      const { revenueCents, expenseCents, profitCents } = data.totals;
      expect(data.months.at(-1)).toEqual({ month: "2030-02", revenueCents, expenseCents, profitCents });
    });
  });

  describe("consultas sem valor", () => {
    it("missingIncomeCount conta as COMPLETED do mes sem ganho (valor 0 tira da conta), como /finance/indicators", async () => {
      await appointmentIncome(100, "2030-02-05");
      await appointmentIncome(0, "2030-02-06");
      await insertAppointment(ctx, { startsAt: at("2030-02-07", "10:00"), status: "COMPLETED" });
      await insertAppointment(ctx, { startsAt: at("2030-02-08", "10:00"), status: "COMPLETED" });
      await insertAppointment(ctx, { startsAt: at("2030-03-02", "10:00"), status: "COMPLETED" }); // outro mes
      await insertAppointment(ctx, { startsAt: at("2030-02-09", "10:00"), status: "NO_SHOW" });

      const data = await get("month=2030-02");
      const { current } = (await ctx.asOwner.get(`${INDICATORS}?month=2030-02`)).body.data;

      expect(data.missingIncomeCount).toBe(2);
      expect(data.missingIncomeCount).toBe(current.missingIncomeCount);
    });
  });

  describe("privacidade", () => {
    it("nenhum dado de paciente: so as chaves do contrato, sem nome, telefone, e-mail nem id de consulta", async () => {
      await prisma.user.update({ where: { id: ctx.patient.id }, data: { phone: "+5583977776666" } });
      const own = await appointmentIncome(30000, "2030-02-05");
      const guest = await insertGuest(ctx, {
        startsAt: at("2030-02-06", "10:00"),
        status: "COMPLETED",
        name: "Avulso Secreto",
        phone: "+5583955554444",
      });
      await entry("INCOME", 10000, "2030-02-06", { appointmentId: guest.id });
      await entry("EXPENSE", 2000, "2030-02-07");
      await insertAppointment(ctx, { startsAt: new Date(at("2030-02-08", "10:00").getTime() + HOUR), status: "COMPLETED" });

      const res = await ctx.asOwner.get(`${DASHBOARD}?month=2030-02`);
      expect(res.status).toBe(200);

      const allowed = new Set([
        "data",
        "month",
        "throughDate",
        "totals",
        "revenueCents",
        "expenseCents",
        "fixedExpenseCents",
        "variableExpenseCents",
        "profitCents",
        "daily",
        "date",
        "revenueByService",
        "serviceId",
        "name",
        "count",
        "otherRevenue",
        "expenseByCategory",
        "category",
        "marketing",
        "months",
        "missingIncomeCount",
      ]);
      expect([...allKeys(res.body)].filter((key) => !allowed.has(key))).toEqual([]);

      const text = JSON.stringify(res.body);
      for (const secret of [
        "Maria Paciente",
        "paciente@example.com",
        "5583977776666",
        "83977776666",
        "Avulso Secreto",
        "5583955554444",
        own.id,
        guest.id,
        ctx.patient.id,
      ]) {
        expect(text, secret).not.toContain(secret);
      }
    });
  });
});
