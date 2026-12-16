import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { HOUR, at, setupAgenda } from "../../../test/agenda.js";

const FIN = "/api/admin/finance/indicators";

describe("indicadores financeiros (GET /api/admin/finance/indicators)", () => {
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
  let counter = 0;
  async function patient(phone) {
    counter += 1;
    return prisma.user.create({
      data: { name: `P${counter}`, email: `f${counter}-${Date.now()}@example.com`, phone, passwordHash: "x".repeat(60) },
    });
  }
  const completed = (startsAt, patientId) =>
    prisma.appointment.create({
      data: {
        patientId,
        professionalId: ctx.clinic.professional.id,
        serviceId: ctx.clinic.short.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + HOUR),
        status: "COMPLETED",
      },
    });
  const get = async (month = "2030-02", who = ctx.asOwner) => (await who.get(`${FIN}?month=${month}`)).body.data;

  describe("acesso", () => {
    it("so a proprietaria: recepcao 403 sem dado (mesmo com mes invalido), anonimo 401", async () => {
      expect((await ctx.anonymous.get(`${FIN}?month=2030-02`)).status).toBe(401);
      for (const query of ["month=2030-02", "month=lixo", ""]) {
        const res = await ctx.asReception.get(`${FIN}?${query}`);
        expect(res.status, query).toBe(403);
        expect(res.body).toEqual({ error: { code: "FORBIDDEN", message: "Sem permissão para esta ação." } });
      }
    });

    it("422 para mes ausente, invalido ou parametro extra", async () => {
      for (const query of ["", "month=2030-13", "month=2030-02&x=1"]) {
        expect((await ctx.asOwner.get(`${FIN}?${query}`)).status, query).toBe(422);
      }
    });

    it("formato do contrato: month, previousMonth, timeZone, current e previous (campos do plano)", async () => {
      const data = await get();
      expect(Object.keys(data).sort()).toEqual(["current", "month", "previous", "previousMonth", "timeZone"]);
      expect(Object.keys(data.current).sort()).toEqual(
        [
          "cacCents",
          "expenseCents",
          "fixedExpenseCents",
          "marketingCents",
          "missingIncomeCount",
          "newPatients",
          "profitCents",
          "revenueCents",
          "roiCentsPerReal",
          "variableExpenseCents",
        ].sort(),
      );
    });
  });

  describe("receita, gastos, lucro e ROI", () => {
    it("receita = ganhos do mes (da consulta e lancados), gastos = gastos do mes, lucro = diferenca", async () => {
      const a = await completed(at("2030-02-05", "10:00"), ctx.patient.id);
      await entry("INCOME", 400000, "2030-02-05", { appointmentId: a.id }); // ganho de consulta
      await entry("INCOME", 200000, "2030-02-10"); // ganho lancado
      await entry("EXPENSE", 150000, "2030-02-12");
      await entry("EXPENSE", 250000, "2030-02-20", { marketing: true });
      await entry("INCOME", 999999, "2030-03-01"); // outro mes
      await entry("EXPENSE", 999999, "2030-01-31");

      const { current } = await get();

      expect(current).toMatchObject({ revenueCents: 600000, expenseCents: 400000, profitCents: 200000, marketingCents: 250000 });
    });

    it("ROI: lucro R$ 6.000 e gastos R$ 4.000 -> 150 (R$ 1,50 por R$ 1)", async () => {
      await entry("INCOME", 1000000, "2030-02-05");
      await entry("EXPENSE", 400000, "2030-02-06");
      expect((await get()).current.roiCentsPerReal).toBe(150);
    });

    it("prejuizo: lucro e ROI negativos; sem gastos: ROI nulo", async () => {
      await entry("INCOME", 100000, "2030-02-05");
      await entry("EXPENSE", 400000, "2030-02-06");
      expect((await get()).current).toMatchObject({ profitCents: -300000, roiCentsPerReal: -75 });

      expect((await get("2030-01")).current).toMatchObject({ revenueCents: 0, profitCents: 0, roiCentsPerReal: null });
    });

    it("os limites do mes pela data local do lancamento (28/02 e 01/03; 31/01 e 01/02)", async () => {
      await entry("INCOME", 100, "2030-01-31");
      await entry("INCOME", 200, "2030-02-01");
      await entry("INCOME", 400, "2030-02-28");
      await entry("INCOME", 800, "2030-03-01");
      expect((await get("2030-02")).current.revenueCents).toBe(600);
      expect((await get("2030-03")).current.revenueCents).toBe(800);
    });

    it("mes anterior pelo mesmo calculo", async () => {
      await entry("INCOME", 5000, "2030-01-15");
      await entry("INCOME", 9000, "2030-02-15");
      const data = await get("2030-02");
      expect(data.previousMonth).toBe("2030-01");
      expect(data.previous.revenueCents).toBe(5000);
      expect(data.current.revenueCents).toBe(9000);
    });

    it("consultas realizadas sem valor no mes (a receita pode estar incompleta)", async () => {
      const paid = await completed(at("2030-02-05", "10:00"), ctx.patient.id);
      await entry("INCOME", 100, "2030-02-05", { appointmentId: paid.id });
      await completed(at("2030-02-06", "10:00"), ctx.patient.id);
      await completed(at("2030-02-07", "10:00"), ctx.patient.id);
      await completed(at("2030-03-02", "10:00"), ctx.patient.id); // outro mes

      expect((await get()).current.missingIncomeCount).toBe(2);
    });

    it("valor 0 (sem cobranca) tira a consulta da lista de 'sem valor'", async () => {
      const row = await completed(at("2030-02-05", "10:00"), ctx.patient.id);
      await entry("INCOME", 0, "2030-02-05", { appointmentId: row.id });
      const { current } = await get();
      expect(current).toMatchObject({ missingIncomeCount: 0, revenueCents: 0 });
    });
  });

  describe("pacientes novos e CAC", () => {
    it("novo = primeira consulta realizada na clinica no mes; CAC = gasto de divulgacao / novos", async () => {
      const returning = await patient("+5583922220001");
      const newA = await patient("+5583922220002");
      const newB = await patient("+5583922220003");
      await completed(at("2030-01-10", "10:00"), returning.id);
      await completed(at("2030-02-05", "10:00"), returning.id);
      await completed(at("2030-02-06", "10:00"), newA.id);
      await completed(at("2030-02-07", "10:00"), newB.id);
      await completed(at("2030-02-08", "10:00"), newB.id); // voltou no mesmo mes: ainda e "novo" so uma vez
      await entry("EXPENSE", 85000, "2030-02-02", { marketing: true });
      await entry("EXPENSE", 999000, "2030-02-03"); // gasto comum nao e divulgacao

      const { current } = await get();

      expect(current).toMatchObject({ newPatients: 2, marketingCents: 85000, cacCents: 42500 });
    });

    it("sem paciente novo: CAC nulo; sem divulgacao e com novos: CAC zero", async () => {
      const p = await patient("+5583922220010");
      await completed(at("2030-01-10", "10:00"), p.id);
      await completed(at("2030-02-05", "10:00"), p.id);
      await entry("EXPENSE", 85000, "2030-02-02", { marketing: true });
      expect((await get()).current).toMatchObject({ newPatients: 0, cacCents: null });

      const q = await patient("+5583922220011");
      await completed(at("2030-03-05", "10:00"), q.id);
      expect((await get("2030-03")).current).toMatchObject({ newPatients: 1, marketingCents: 0, cacCents: 0 });
    });

    it("paciente avulso com o mesmo telefone da conta e a mesma pessoa", async () => {
      const account = await patient("+5583922220020");
      await completed(at("2030-01-10", "10:00"), account.id);
      await prisma.appointment.create({
        data: {
          patientId: null,
          guestName: "Avulso",
          guestPhone: "+5583922220020",
          source: "OFFSITE",
          professionalId: ctx.clinic.professional.id,
          serviceId: ctx.clinic.short.id,
          startsAt: at("2030-02-05", "10:00"),
          endsAt: at("2030-02-05", "11:00"),
          status: "COMPLETED",
        },
      });
      expect((await get()).current.newPatients).toBe(0);
    });
  });
});
