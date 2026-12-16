import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../database/prisma.js";
import { setupAgenda } from "../../../test/agenda.js";

const FIN = "/api/admin/finance";
const FIXED = `${FIN}/fixed-expenses`;
const ID = "00000000-0000-4000-8000-000000000000";
// setupAgenda: o relogio comeca em 2030-03-04 09:00 (America/Fortaleza); mes atual = 2030-03.
const input = (overrides = {}) => ({
  category: "Aluguel",
  amountCents: 250000,
  dayOfMonth: 5,
  startMonth: "2030-03",
  ...overrides,
});
const asDate = (month) => new Date(`${month}-01T00:00:00Z`);
const dayOf = (date) => date.toISOString().slice(0, 10);

describe("gasto fixo (/api/admin/finance/fixed-expenses)", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAgenda();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  // Avanca o relogio e renova as sessoes da equipe (senao a sessao vence pelo tempo parado).
  const moveTo = async (date) => {
    ctx.clock.set(date);
    await prisma.staffSession.updateMany({
      data: { lastSeenAt: date, expiresAt: new Date(date.getTime() + 3 * 60 * 60 * 1000) },
    });
  };
  const create = (overrides = {}, who = ctx.asOwner) => who.post(FIXED, input(overrides));
  const entriesOf = (fixedExpenseId) =>
    prisma.financeEntry.findMany({ where: { fixedExpenseId }, orderBy: { fixedMonth: "asc" } });
  const audits = (action) => prisma.auditLog.findMany({ where: { action } });
  // Gasto fixo direto no banco (sem gerar meses), para provar a geracao sob demanda.
  const seedFixed = (overrides = {}) =>
    prisma.fixedExpense.create({
      data: {
        category: "Internet",
        amountCents: 12000,
        dayOfMonth: 10,
        startMonth: asDate("2030-01"),
        createdByStaffId: ctx.staff.owner.id,
        ...overrides,
      },
    });

  describe("cadastro e geracao dos meses", () => {
    it("201: gera do mes de inicio ate o mes atual, com os valores do gasto e o dia do mes", async () => {
      const res = await create({ startMonth: "2030-01", description: "Sala", marketing: false });

      expect(res.status).toBe(201);
      expect(res.body.data.fixedExpense).toMatchObject({
        category: "Aluguel",
        description: "Sala",
        amountCents: 250000,
        dayOfMonth: 5,
        startMonth: "2030-01",
        endMonth: null,
        marketing: false,
        ended: false,
        generatedMonths: 3,
      });
      const rows = await entriesOf(res.body.data.fixedExpense.id);
      expect(rows.map((row) => dayOf(row.occurredOn))).toEqual(["2030-01-05", "2030-02-05", "2030-03-05"]);
      expect(rows.map((row) => dayOf(row.fixedMonth))).toEqual(["2030-01-01", "2030-02-01", "2030-03-01"]);
      expect(rows[0]).toMatchObject({
        kind: "EXPENSE",
        amountCents: 250000,
        category: "Aluguel",
        description: "Sala",
        marketing: false,
        appointmentId: null,
        createdByStaffId: ctx.staff.owner.id,
      });
      const [audit] = await audits("finance.fixed_expense_created");
      expect(JSON.parse(audit.details)).toEqual({ marketing: false, generatedMonths: 3 });
      expect(audit.details).not.toMatch(/Aluguel|Sala|250000/);
    });

    it("padrao: o mes atual (um lancamento); retroativo de 12 meses aceito e de 13 recusado", async () => {
      const current = await create({ startMonth: undefined });
      expect(current.status).toBe(201);
      expect(current.body.data.fixedExpense).toMatchObject({ startMonth: "2030-03", generatedMonths: 1 });

      const year = await create({ startMonth: "2029-03" });
      expect(year.status).toBe(201);
      expect(year.body.data.fixedExpense.generatedMonths).toBe(13);

      const tooOld = await create({ startMonth: "2029-02" });
      expect(tooOld.status).toBe(422);
      expect(tooOld.body.error.details[0].field).toBe("startMonth");
    });

    it("inicio futuro (ate 12 meses a frente) nao gera nada; o mes entra quando chega", async () => {
      expect((await create({ startMonth: "2031-04" })).status).toBe(422);
      const future = (await create({ startMonth: "2030-05" })).body.data.fixedExpense;
      expect(future.generatedMonths).toBe(0);
      expect(await entriesOf(future.id)).toHaveLength(0);

      await moveTo(new Date("2030-04-10T15:00:00Z"));
      await ctx.asOwner.get(`${FIN}/entries?month=2030-04`);
      expect(await entriesOf(future.id)).toHaveLength(0);

      await moveTo(new Date("2030-05-02T15:00:00Z"));
      await ctx.asOwner.get(`${FIN}/entries?month=2030-05`);
      expect((await entriesOf(future.id)).map((row) => dayOf(row.fixedMonth))).toEqual(["2030-05-01"]);
    });

    it("dia 31 cai no ultimo dia dos meses curtos: fevereiro comum, bissexto e abril", async () => {
      const common = (await create({ dayOfMonth: 31, startMonth: "2030-01" })).body.data.fixedExpense;
      expect((await entriesOf(common.id)).map((row) => dayOf(row.occurredOn))).toEqual([
        "2030-01-31",
        "2030-02-28",
        "2030-03-31",
      ]);

      await moveTo(new Date("2032-03-10T15:00:00Z"));
      const leap = (await create({ dayOfMonth: 31, startMonth: "2032-02" })).body.data.fixedExpense;
      expect((await entriesOf(leap.id)).map((row) => dayOf(row.occurredOn))).toEqual(["2032-02-29", "2032-03-31"]);

      await moveTo(new Date("2030-05-10T15:00:00Z"));
      const april = (await create({ dayOfMonth: 31, startMonth: "2030-04" })).body.data.fixedExpense;
      expect((await entriesOf(april.id)).map((row) => dayOf(row.occurredOn))).toEqual(["2030-04-30", "2030-05-31"]);
    });

    it("virada de mes no fuso: 23:00 de 30/11 em Fortaleza (02:00 UTC de 01/12) ainda e novembro", async () => {
      const fixed = await seedFixed({ startMonth: asDate("2030-10") });

      await moveTo(new Date("2030-12-01T02:00:00Z"));
      const before = await ctx.asOwner.get(FIXED);
      expect(before.body.data.currentMonth).toBe("2030-11");
      expect((await entriesOf(fixed.id)).map((row) => dayOf(row.fixedMonth))).toEqual(["2030-10-01", "2030-11-01"]);

      await moveTo(new Date("2030-12-01T03:00:00Z"));
      const after = await ctx.asOwner.get(FIXED);
      expect(after.body.data.currentMonth).toBe("2030-12");
      expect((await entriesOf(fixed.id)).map((row) => dayOf(row.fixedMonth))).toEqual([
        "2030-10-01",
        "2030-11-01",
        "2030-12-01",
      ]);
    });

    it("leituras em paralelo geram UM lancamento por mes (a chave unica decide)", async () => {
      const fixed = await seedFixed({ startMonth: asDate("2029-10") });
      const other = await seedFixed({ category: "Software", startMonth: asDate("2029-12") });

      const results = await Promise.all([
        ctx.asOwner.get(FIXED),
        ctx.asOwner.get(`${FIN}/entries?month=2030-03`),
        ctx.asOwner.get(`${FIN}/dashboard?month=2030-03`),
        ctx.asOwner.get(`${FIN}/categories`),
        ctx.asOwner.get(`${FIN}/indicators?month=2030-03`),
      ]);

      expect(results.map((res) => res.status)).toEqual([200, 200, 200, 200, 200]);
      expect(await entriesOf(fixed.id)).toHaveLength(6); // out/2029 a mar/2030
      expect(await entriesOf(other.id)).toHaveLength(4);
      // Uma segunda rodada nao muda nada.
      await ctx.asOwner.get(FIXED);
      expect(await prisma.financeEntry.count()).toBe(10);
    });

    it("a geracao nao sobrescreve um mes que ja existe", async () => {
      const fixed = await seedFixed({ startMonth: asDate("2030-02") });
      await prisma.financeEntry.create({
        data: {
          kind: "EXPENSE",
          amountCents: 777,
          occurredOn: new Date("2030-02-10T00:00:00Z"),
          category: "Internet",
          fixedExpenseId: fixed.id,
          fixedMonth: asDate("2030-02"),
          createdByStaffId: ctx.staff.owner.id,
        },
      });

      await ctx.asOwner.get(FIXED);

      const rows = await entriesOf(fixed.id);
      expect(rows.map((row) => row.amountCents)).toEqual([777, 12000]);
    });

    it("a geracao nao entra na auditoria (e efeito do cadastro)", async () => {
      await seedFixed();
      await ctx.asOwner.get(FIXED);
      expect(await prisma.auditLog.count({ where: { action: { startsWith: "finance." } } })).toBe(0);
    });

    it("violacao da chave unica no meio da geracao e tratada fora da transacao: ja existe, sem erro", async () => {
      const fixed = await seedFixed({ startMonth: asDate("2030-02") });
      const original = prisma.$transaction.bind(prisma);
      vi.spyOn(prisma, "$transaction").mockImplementationOnce(async (...args) => {
        await original(...args); // outra requisicao "ja inseriu" os meses...
        throw Object.assign(new Error("duplicado"), { code: "P2002" }); // ...e esta recebe a violacao
      });

      const res = await ctx.asOwner.get(FIXED);

      expect(res.status).toBe(200);
      expect(await entriesOf(fixed.id)).toHaveLength(2);
    });

    it("conflito de transacao (P2034): repete UMA vez e funciona", async () => {
      const fixed = await seedFixed({ startMonth: asDate("2030-02") });
      vi.spyOn(prisma, "$transaction").mockRejectedValueOnce(Object.assign(new Error("deadlock"), { code: "P2034" }));

      const res = await ctx.asOwner.get(FIXED);

      expect(res.status).toBe(200);
      expect(await entriesOf(fixed.id)).toHaveLength(2);
    });

    it("P2034 de novo na repeticao: 503 SERVICE_BUSY com Retry-After, sem omitir mes em silencio", async () => {
      const fixed = await seedFixed({ startMonth: asDate("2030-02") });
      const spy = vi
        .spyOn(prisma, "$transaction")
        .mockRejectedValue(Object.assign(new Error("deadlock"), { code: "P2034" }));

      const res = await ctx.asOwner.get(`${FIN}/dashboard?month=2030-03`);

      expect(res.status).toBe(503);
      expect(res.body.error.code).toBe("SERVICE_BUSY");
      expect(res.headers["retry-after"]).toBe("5");
      expect(spy).toHaveBeenCalledTimes(2);
      expect(await entriesOf(fixed.id)).toHaveLength(0);
    });
  });

  describe("validacao", () => {
    it("422: dia 0, 32 e fracionado; valor 0, negativo, fracionado e acima de R$ 1 milhao", async () => {
      for (const overrides of [
        { dayOfMonth: 0 },
        { dayOfMonth: 32 },
        { dayOfMonth: 1.5 },
        { dayOfMonth: "5" },
        { amountCents: 0 },
        { amountCents: -1 },
        { amountCents: 10.5 },
        { amountCents: 100_000_001 },
        { category: "" },
        { category: "x".repeat(41) },
        { description: "x".repeat(141) },
        { startMonth: "2030-13" },
        { endMonth: "2030-02", startMonth: "2030-03" },
        { fixedExpenseId: ID },
        { createdByStaffId: ctx.staff.owner.id },
      ]) {
        const res = await create(overrides);
        expect(res.status, JSON.stringify(overrides)).toBe(422);
      }
      expect(await prisma.fixedExpense.count()).toBe(0);
      expect((await create({ amountCents: 100_000_000, dayOfMonth: 31 })).status).toBe(201);
    });

    it("POST e PATCH /finance/entries recusam fixedExpenseId e fixedMonth (um lancamento manual nunca se passa por gerado)", async () => {
      const fixed = (await create()).body.data.fixedExpense;
      const manual = { kind: "EXPENSE", amountCents: 100, occurredOn: "2030-03-04", category: "X" };
      for (const extra of [{ fixedExpenseId: fixed.id }, { fixedMonth: "2030-03-01" }]) {
        expect((await ctx.asOwner.post(`${FIN}/entries`, { ...manual, ...extra })).status).toBe(422);
      }
      const created = (await ctx.asOwner.post(`${FIN}/entries`, manual)).body.data.entry;
      for (const extra of [{ fixedExpenseId: fixed.id }, { fixedMonth: "2030-03-01" }]) {
        expect((await ctx.asOwner.patch(`${FIN}/entries/${created.id}`, { amountCents: 1, ...extra })).status).toBe(422);
      }
      expect((await prisma.financeEntry.findUniqueOrThrow({ where: { id: created.id } })).fixedExpenseId).toBeNull();
    });

    it("fixed_expense_id e fixed_month sempre juntos: todo lancamento gerado tem os dois", async () => {
      await create({ startMonth: "2029-12" });
      await create({ category: "Software" });
      const rows = await prisma.financeEntry.findMany({ where: { OR: [{ fixedExpenseId: { not: null } }, { fixedMonth: { not: null } }] } });
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        expect(row.fixedExpenseId).not.toBeNull();
        expect(row.fixedMonth).not.toBeNull();
      }
    });
  });

  describe("teto de 50 gastos vigentes", () => {
    it("o 51o vigente da 409 FIXED_EXPENSE_LIMIT; encerrado nao conta", async () => {
      await prisma.fixedExpense.createMany({
        data: Array.from({ length: 49 }, (_, index) => ({
          category: `Categoria ${index}`,
          amountCents: 100,
          dayOfMonth: 1,
          startMonth: asDate("2030-03"),
          createdByStaffId: ctx.staff.owner.id,
        })),
      });
      await prisma.fixedExpense.create({
        data: {
          category: "Terminou",
          amountCents: 100,
          dayOfMonth: 1,
          startMonth: asDate("2029-01"),
          endMonth: asDate("2029-06"),
          createdByStaffId: ctx.staff.owner.id,
        },
      });

      expect((await create()).status).toBe(201); // o 50o vigente
      const over = await create({ category: "Demais" });
      expect(over.status).toBe(409);
      expect(over.body.error.code).toBe("FIXED_EXPENSE_LIMIT");
      expect(await prisma.fixedExpense.count()).toBe(51); // 49 + terminou + o 50o
    });
  });

  describe("GET /fixed-expenses", () => {
    it("os em vigor primeiro (por categoria), depois os encerrados, com currentMonth", async () => {
      await prisma.fixedExpense.create({
        data: {
          category: "Antigo",
          amountCents: 100,
          dayOfMonth: 1,
          startMonth: asDate("2029-01"),
          endMonth: asDate("2029-06"),
          createdByStaffId: ctx.staff.owner.id,
        },
      });
      await create({ category: "Zeladoria" });
      await create({ category: "Aluguel" });

      const res = await ctx.asOwner.get(FIXED);

      expect(res.status).toBe(200);
      expect(res.body.data.currentMonth).toBe("2030-03");
      expect(res.body.data.fixedExpenses.map((item) => [item.category, item.ended])).toEqual([
        ["Aluguel", false],
        ["Zeladoria", false],
        ["Antigo", true],
      ]);
      expect(Object.keys(res.body.data.fixedExpenses[0]).sort()).toEqual(
        ["amountCents", "category", "createdAt", "dayOfMonth", "description", "endMonth", "ended", "generatedMonths", "id", "marketing", "startMonth", "updatedAt"].sort(),
      );
    });
  });

  describe("PATCH /fixed-expenses/:id (do mes atual em diante)", () => {
    it("muda o gasto e o lancamento do mes atual; os meses anteriores ficam como estavam", async () => {
      const fixed = (await create({ startMonth: "2030-01" })).body.data.fixedExpense;

      const res = await ctx.asOwner.patch(`${FIXED}/${fixed.id}`, {
        amountCents: 300000,
        dayOfMonth: 20,
        category: "Aluguel da sala",
        description: null,
        marketing: true,
      });

      expect(res.status).toBe(200);
      expect(res.body.data.fixedExpense).toMatchObject({ amountCents: 300000, dayOfMonth: 20, marketing: true });
      const rows = await entriesOf(fixed.id);
      expect(rows.map((row) => [row.amountCents, dayOf(row.occurredOn), row.category, row.marketing])).toEqual([
        [250000, "2030-01-05", "Aluguel", false],
        [250000, "2030-02-05", "Aluguel", false],
        [300000, "2030-03-20", "Aluguel da sala", true],
      ]);
      const [audit] = await audits("finance.fixed_expense_updated");
      expect(JSON.parse(audit.details).fields.sort()).toEqual(["amountCents", "category", "dayOfMonth", "description", "marketing"]);
      expect(audit.details).not.toMatch(/300000|Aluguel/);
    });

    it("meses passados ainda nao gerados nascem com o valor ANTIGO (edicao direta, sem listar antes)", async () => {
      const fixed = await seedFixed({ startMonth: asDate("2030-01"), amountCents: 12000, dayOfMonth: 10 });
      expect(await entriesOf(fixed.id)).toHaveLength(0);

      const res = await ctx.asOwner.patch(`${FIXED}/${fixed.id}`, { amountCents: 99000, dayOfMonth: 20 });

      expect(res.status).toBe(200);
      const rows = await entriesOf(fixed.id);
      expect(rows.map((row) => [dayOf(row.fixedMonth), row.amountCents, dayOf(row.occurredOn)])).toEqual([
        ["2030-01-01", 12000, "2030-01-10"],
        ["2030-02-01", 12000, "2030-02-10"],
        ["2030-03-01", 99000, "2030-03-20"],
      ]);
    });

    it("fim = mes anterior sem listar antes: os meses passados saem com o valor antigo e o atual nao existe", async () => {
      const fixed = await seedFixed({ startMonth: asDate("2030-01"), amountCents: 12000 });
      const res = await ctx.asOwner.patch(`${FIXED}/${fixed.id}`, { endMonth: "2030-02", amountCents: 500 });
      expect(res.status).toBe(200);
      expect((await entriesOf(fixed.id)).map((row) => [dayOf(row.fixedMonth), row.amountCents])).toEqual([
        ["2030-01-01", 12000],
        ["2030-02-01", 12000],
      ]);
    });

    it("o mes atual que faltava e gerado na hora, com os valores novos", async () => {
      const fixed = await seedFixed({ startMonth: asDate("2030-03") });
      const res = await ctx.asOwner.patch(`${FIXED}/${fixed.id}`, { amountCents: 5000 });
      expect(res.status).toBe(200);
      expect((await entriesOf(fixed.id)).map((row) => row.amountCents)).toEqual([5000]);
    });

    it("startMonth nao se edita (422); corpo vazio e campo desconhecido tambem", async () => {
      const fixed = (await create()).body.data.fixedExpense;
      for (const body of [{ startMonth: "2030-02" }, {}, { lixo: 1 }, { dayOfMonth: 0 }, { amountCents: 0 }]) {
        expect((await ctx.asOwner.patch(`${FIXED}/${fixed.id}`, body)).status, JSON.stringify(body)).toBe(422);
      }
    });

    it("404 para gasto inexistente; 422 para id malformado", async () => {
      expect((await ctx.asOwner.patch(`${FIXED}/${ID}`, { amountCents: 1 })).status).toBe(404);
      expect((await ctx.asOwner.patch(`${FIXED}/nao-e-uuid`, { amountCents: 1 })).status).toBe(422);
    });

    it("fim = mes anterior apaga so o lancamento do mes atual; meses passados ficam", async () => {
      const fixed = (await create({ startMonth: "2030-01" })).body.data.fixedExpense;

      const res = await ctx.asOwner.patch(`${FIXED}/${fixed.id}`, { endMonth: "2030-02" });

      expect(res.status).toBe(200);
      expect(res.body.data.fixedExpense).toMatchObject({ endMonth: "2030-02", ended: true, generatedMonths: 2 });
      expect((await entriesOf(fixed.id)).map((row) => dayOf(row.fixedMonth))).toEqual(["2030-01-01", "2030-02-01"]);
      expect(JSON.parse((await audits("finance.fixed_expense_updated"))[0].details)).toEqual({ fields: ["endMonth"] });
    });

    it("fim antes do mes anterior ou antes do inicio: 422; o mes de fim pode voltar a vazio", async () => {
      const fixed = (await create({ startMonth: "2030-01" })).body.data.fixedExpense;
      expect((await ctx.asOwner.patch(`${FIXED}/${fixed.id}`, { endMonth: "2030-01" })).status).toBe(422);
      expect((await ctx.asOwner.patch(`${FIXED}/${fixed.id}`, { endMonth: "2029-12" })).status).toBe(422);

      expect((await ctx.asOwner.patch(`${FIXED}/${fixed.id}`, { endMonth: "2030-06" })).status).toBe(200);
      const cleared = await ctx.asOwner.patch(`${FIXED}/${fixed.id}`, { endMonth: null });
      expect(cleared.status).toBe(200);
      expect(cleared.body.data.fixedExpense.endMonth).toBeNull();
    });

    it("gasto encerrado e so leitura: PATCH e encerrar de novo dao 409 FIXED_EXPENSE_ENDED", async () => {
      const fixed = (await create({ startMonth: "2030-01" })).body.data.fixedExpense;
      await ctx.asOwner.patch(`${FIXED}/${fixed.id}`, { endMonth: "2030-02" });

      const patch = await ctx.asOwner.patch(`${FIXED}/${fixed.id}`, { amountCents: 1 });
      const end = await ctx.asOwner.post(`${FIXED}/${fixed.id}/end`);

      expect(patch.status).toBe(409);
      expect(patch.body.error.code).toBe("FIXED_EXPENSE_ENDED");
      expect(end.status).toBe(409);
      expect(end.body.error.code).toBe("FIXED_EXPENSE_ENDED");
    });
  });

  describe("POST /fixed-expenses/:id/end", () => {
    it("grava o fim = mes atual (entra pela ultima vez neste mes); repetir nao muda nem audita de novo", async () => {
      const fixed = (await create({ startMonth: "2030-01" })).body.data.fixedExpense;

      const first = await ctx.asOwner.post(`${FIXED}/${fixed.id}/end`);
      const again = await ctx.asOwner.post(`${FIXED}/${fixed.id}/end`);

      expect(first.status).toBe(200);
      expect(first.body.data.fixedExpense).toMatchObject({ endMonth: "2030-03", ended: false, generatedMonths: 3 });
      expect(again.status).toBe(200);
      expect(again.body.data.fixedExpense.endMonth).toBe("2030-03");
      const rows = await audits("finance.fixed_expense_ended");
      expect(rows).toHaveLength(1);
      expect(rows[0].details).toBeNull();

      // O mes seguinte nao gera mais; o gasto passa a encerrado.
      await moveTo(new Date("2030-04-03T15:00:00Z"));
      const list = await ctx.asOwner.get(FIXED);
      expect(list.body.data.fixedExpenses[0]).toMatchObject({ ended: true, generatedMonths: 3 });
      expect(await entriesOf(fixed.id)).toHaveLength(3);
    });

    it("404 inexistente; gasto que ainda nao comecou nao se encerra (422)", async () => {
      expect((await ctx.asOwner.post(`${FIXED}/${ID}/end`)).status).toBe(404);
      const future = (await create({ startMonth: "2030-06" })).body.data.fixedExpense;
      expect((await ctx.asOwner.post(`${FIXED}/${future.id}/end`)).status).toBe(422);
    });
  });

  describe("lancamento gerado: nao se corrige nem se apaga", () => {
    it("PATCH e DELETE em /finance/entries/:id dao 409 FIXED_EXPENSE_ENTRY e nada muda", async () => {
      const fixed = (await create()).body.data.fixedExpense;
      const [entry] = await entriesOf(fixed.id);

      const patch = await ctx.asOwner.patch(`${FIN}/entries/${entry.id}`, { amountCents: 1 });
      const del = await ctx.asOwner.delete(`${FIN}/entries/${entry.id}`);

      expect(patch.status).toBe(409);
      expect(patch.body.error.code).toBe("FIXED_EXPENSE_ENTRY");
      expect(del.status).toBe(409);
      expect(del.body.error.code).toBe("FIXED_EXPENSE_ENTRY");
      expect((await prisma.financeEntry.findUniqueOrThrow({ where: { id: entry.id } })).amountCents).toBe(250000);
    });

    it("a lista de lancamentos traz fixedExpense { id, dayOfMonth } no gerado e null no manual", async () => {
      const fixed = (await create({ dayOfMonth: 12 })).body.data.fixedExpense;
      await ctx.asOwner.post(`${FIN}/entries`, { kind: "EXPENSE", amountCents: 900, occurredOn: "2030-03-04", category: "Luz" });

      const res = await ctx.asOwner.get(`${FIN}/entries?month=2030-03`);

      const byCategory = Object.fromEntries(res.body.data.entries.map((entry) => [entry.category, entry]));
      expect(byCategory.Aluguel.fixedExpense).toEqual({ id: fixed.id, dayOfMonth: 12 });
      expect(byCategory.Luz.fixedExpense).toBeNull();
    });

    it("filtro expenseType: FIXED, VARIABLE; com kind INCOME e 422", async () => {
      await create();
      await ctx.asOwner.post(`${FIN}/entries`, { kind: "EXPENSE", amountCents: 900, occurredOn: "2030-03-04", category: "Luz" });
      await ctx.asOwner.post(`${FIN}/entries`, { kind: "INCOME", amountCents: 5000, occurredOn: "2030-03-04", category: "Aula" });

      const names = async (query) =>
        (await ctx.asOwner.get(`${FIN}/entries?month=2030-03${query}`)).body.data.entries.map((entry) => entry.category).sort();
      expect(await names("&expenseType=FIXED")).toEqual(["Aluguel"]);
      expect(await names("&expenseType=VARIABLE")).toEqual(["Luz"]);
      expect(await names("&expenseType=VARIABLE&kind=EXPENSE")).toEqual(["Luz"]);
      expect(await names("")).toEqual(["Aluguel", "Aula", "Luz"]);
      expect((await ctx.asOwner.get(`${FIN}/entries?month=2030-03&expenseType=FIXED&kind=INCOME`)).status).toBe(422);
      expect((await ctx.asOwner.get(`${FIN}/entries?month=2030-03&expenseType=OUTRO`)).status).toBe(422);
    });

    it("as categorias sugeridas incluem as dos gastos fixos", async () => {
      await create({ category: "Mensalidade da agencia" });
      const res = await ctx.asOwner.get(`${FIN}/categories`);
      expect(res.body.data.categories).toContain("Mensalidade da agencia");
    });
  });

  describe("DELETE /fixed-expenses/:id (cadastro por engano)", () => {
    it("apaga o gasto e TODOS os lancamentos gerados, inclusive de meses passados, e audita a contagem", async () => {
      const fixed = (await create({ startMonth: "2029-11" })).body.data.fixedExpense;
      const keep = (await create({ category: "Outro" })).body.data.fixedExpense;
      expect(fixed.generatedMonths).toBe(5);

      const res = await ctx.asOwner.delete(`${FIXED}/${fixed.id}`);

      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({ removedEntries: 5 });
      expect(await prisma.fixedExpense.count({ where: { id: fixed.id } })).toBe(0);
      expect(await entriesOf(fixed.id)).toHaveLength(0);
      expect(await entriesOf(keep.id)).toHaveLength(1);
      const [audit] = await audits("finance.fixed_expense_deleted");
      expect(JSON.parse(audit.details)).toEqual({ removedEntries: 5 });
      expect((await ctx.asOwner.delete(`${FIXED}/${fixed.id}`)).status).toBe(404);
    });
  });

  describe("totais fixo x variavel", () => {
    it("dashboard: fixo + variavel = gastos, em totals e em cada grupo de expenseByCategory", async () => {
      await create({ amountCents: 250000, category: "Aluguel" });
      await create({ amountCents: 40000, category: "Luz", marketing: true });
      await ctx.asOwner.post(`${FIN}/entries`, { kind: "EXPENSE", amountCents: 9000, occurredOn: "2030-03-04", category: "Luz" });
      await ctx.asOwner.post(`${FIN}/entries`, { kind: "EXPENSE", amountCents: 700, occurredOn: "2030-03-04", category: "Cafe" });

      const res = await ctx.asOwner.get(`${FIN}/dashboard?month=2030-03`);

      const { totals, expenseByCategory } = res.body.data;
      expect(totals).toMatchObject({ expenseCents: 299700, fixedExpenseCents: 290000, variableExpenseCents: 9700 });
      expect(totals.fixedExpenseCents + totals.variableExpenseCents).toBe(totals.expenseCents);
      for (const group of expenseByCategory) {
        expect(group.fixedExpenseCents + group.variableExpenseCents, group.category).toBe(group.expenseCents);
      }
      const find = (category, marketing) => expenseByCategory.find((g) => g.category === category && g.marketing === marketing);
      expect(find("Aluguel", false)).toMatchObject({ fixedExpenseCents: 250000, variableExpenseCents: 0 });
      expect(find("Luz", true)).toMatchObject({ fixedExpenseCents: 40000, variableExpenseCents: 0 });
      expect(find("Luz", false)).toMatchObject({ fixedExpenseCents: 0, variableExpenseCents: 9000 });
      expect(find("Cafe", false)).toMatchObject({ fixedExpenseCents: 0, variableExpenseCents: 700 });
    });

    it("no mes atual o fixo entra no total desde o dia 1, mesmo antes do vencimento; em daily so a partir do dia", async () => {
      await create({ dayOfMonth: 28 });
      const res = await ctx.asOwner.get(`${FIN}/dashboard?month=2030-03`);
      expect(res.body.data.totals.fixedExpenseCents).toBe(250000);
      expect(res.body.data.daily.every((day) => day.expenseCents === 0)).toBe(true); // hoje e dia 4
      expect(res.body.data.months.at(-1).expenseCents).toBe(250000);
    });

    it("indicadores financeiros: fixo e variavel; ROI e CAC usam o total, com a divulgacao do fixo", async () => {
      await create({ amountCents: 100000, category: "Agencia", marketing: true });
      await ctx.asOwner.post(`${FIN}/entries`, { kind: "EXPENSE", amountCents: 20000, occurredOn: "2030-03-04", category: "Anuncio", marketing: true });
      await ctx.asOwner.post(`${FIN}/entries`, { kind: "INCOME", amountCents: 240000, occurredOn: "2030-03-04", category: "Aula" });
      await ctx.asOwner.post(`${FIN}/entries`, { kind: "EXPENSE", amountCents: 20000, occurredOn: "2030-03-04", category: "Luz" });

      const res = await ctx.asOwner.get(`${FIN}/indicators?month=2030-03`);

      expect(res.status).toBe(200);
      expect(res.body.data.current).toMatchObject({
        revenueCents: 240000,
        expenseCents: 140000,
        fixedExpenseCents: 100000,
        variableExpenseCents: 40000,
        marketingCents: 120000, // o fixo marcado como divulgacao entra no CAC
        profitCents: 100000,
        roiCentsPerReal: 71, // 100000 * 100 / 140000
      });
    });

    it("o mes anterior tambem recebe os meses devidos (gerados ate o mes atual)", async () => {
      await create({ startMonth: "2030-01", amountCents: 1000 });
      const res = await ctx.asOwner.get(`${FIN}/indicators?month=2030-02`);
      expect(res.body.data.current).toMatchObject({ fixedExpenseCents: 1000, expenseCents: 1000 });
      expect(res.body.data.previous).toMatchObject({ fixedExpenseCents: 1000 });
    });
  });

  describe("permissao e origem", () => {
    const ROUTES = () => [
      ["GET", (who) => who.get(FIXED)],
      ["POST", (who) => who.post(FIXED, input())],
      ["PATCH", (who) => who.patch(`${FIXED}/${ID}`, { amountCents: 1 })],
      ["POST end", (who) => who.post(`${FIXED}/${ID}/end`)],
      ["DELETE", (who) => who.delete(`${FIXED}/${ID}`)],
    ];

    it("anonimo 401; recepcao 403 sem dado, em todas as rotas novas, e nada e gravado", async () => {
      for (const [name, run] of ROUTES()) {
        expect((await run(ctx.anonymous)).status, name).toBe(401);
        const res = await run(ctx.asReception);
        expect(res.status, name).toBe(403);
        expect(res.body, name).toEqual({ error: { code: "FORBIDDEN", message: "Sem permissão para esta ação." } });
      }
      expect(await prisma.fixedExpense.count()).toBe(0);
    });

    it("todo GET de /finance/* recusa Sec-Fetch-Site que nao seja same-origin (403) e nada e gerado", async () => {
      await seedFixed();
      const paths = [
        `${FIN}/dashboard?month=2030-03`,
        `${FIN}/entries?month=2030-03`,
        `${FIN}/categories`,
        FIXED,
        `${FIN}/indicators?month=2030-03`,
        `${FIN}/appointments/missing-income`,
      ];
      for (const site of ["same-site", "cross-site", "none"]) {
        for (const path of paths) {
          const res = await ctx.asOwner.get(path).set("Sec-Fetch-Site", site);
          expect(res.status, `${site} ${path}`).toBe(403);
          expect(res.body.error.code, `${site} ${path}`).toBe("FORBIDDEN_ORIGIN");
        }
      }
      expect(await prisma.financeEntry.count()).toBe(0);

      const ok = await ctx.asOwner.get(FIXED).set("Sec-Fetch-Site", "same-origin");
      expect(ok.status).toBe(200);
      expect(await prisma.financeEntry.count()).toBe(3);
    });
  });
});
