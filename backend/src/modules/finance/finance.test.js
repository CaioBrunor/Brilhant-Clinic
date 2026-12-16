import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import {
  DAYS,
  DAY,
  HOUR,
  at,
  holdAppointmentLock,
  insertAppointment,
  insertGuest,
  setupAgenda,
  stillPending,
} from "../../../test/agenda.js";

const FIN = "/api/admin/finance";
const NOW_MS = at(DAYS.monday, "09:00").getTime();
const PAST = () => new Date(NOW_MS - 3 * HOUR);
const FUTURE = () => new Date(NOW_MS + 3 * DAY);
const MAX = 100_000_000;

describe("financeiro (/api/admin/finance)", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAgenda();
  });

  const entryBody = (overrides = {}) => ({
    kind: "EXPENSE",
    amountCents: 15000,
    occurredOn: "2030-03-04",
    category: "Material",
    ...overrides,
  });
  const create = (overrides) => ctx.asOwner.post(`${FIN}/entries`, entryBody(overrides));
  const dbEntry = (id) => prisma.financeEntry.findUniqueOrThrow({ where: { id } });

  describe("lancamentos manuais: criar", () => {
    it("201 com o lancamento no formato do contrato, data como AAAA-MM-DD e valor em centavos", async () => {
      const res = await create({ description: "  Resina  ", marketing: false });

      expect(res.status).toBe(201);
      expect(res.body.data.entry).toEqual({
        id: expect.any(String),
        kind: "EXPENSE",
        amountCents: 15000,
        occurredOn: "2030-03-04",
        category: "Material",
        description: "Resina",
        marketing: false,
        appointment: null,
        fixedExpense: null,
        createdAt: ctx.clock().toISOString(),
        updatedAt: ctx.clock().toISOString(),
      });
      const row = await dbEntry(res.body.data.entry.id);
      expect(row).toMatchObject({ createdByStaffId: ctx.staff.owner.id, appointmentId: null });
    });

    it("padroes: sem descricao vira nulo, marketing falso; descricao vazia vira nulo", async () => {
      const bare = (await create()).body.data.entry;
      const blank = (await create({ description: "   " })).body.data.entry;
      expect(bare).toMatchObject({ description: null, marketing: false });
      expect(blank.description).toBeNull();
    });

    it("ganho manual: aceita ganho sem consulta; gasto de divulgacao so em gasto", async () => {
      expect((await create({ kind: "INCOME", category: "Outros ganhos" })).status).toBe(201);
      const marketing = await create({ marketing: true, category: "Anuncios" });
      expect(marketing.body.data.entry.marketing).toBe(true);
    });

    it("a data e gravada em DATE e volta igual, inclusive no ultimo dia do mes e no dia 29/02", async () => {
      for (const day of ["2030-03-31", "2032-02-29", "2030-12-31", "2030-01-01"]) {
        const res = await create({ occurredOn: day });
        expect(res.body.data.entry.occurredOn).toBe(day);
        const [row] = await prisma.$queryRaw`
          SELECT DATE_FORMAT(occurred_on, '%Y-%m-%d') AS d FROM finance_entries WHERE id = ${res.body.data.entry.id}`;
        expect(row.d).toBe(day);
      }
    });

    it("aceita exatamente R$ 1.000.000,00 (100000000 centavos) e R$ 0,01", async () => {
      expect((await create({ amountCents: MAX })).status).toBe(201);
      expect((await create({ amountCents: 1 })).status).toBe(201);
    });

    it("grava a auditoria sem o valor, so o tipo e se e divulgacao", async () => {
      const res = await create({ amountCents: 987654, marketing: true });
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "finance.entry_created" } });

      expect(audit).toMatchObject({ actorStaffId: ctx.staff.owner.id, entityId: res.body.data.entry.id, entityType: "finance_entry", ip: null });
      expect(JSON.parse(audit.details)).toEqual({ kind: "EXPENSE", marketing: true });
      expect(audit.details).not.toMatch(/987654|Material/);
    });

    const invalid = {
      "valor zero": { amountCents: 0 },
      "valor negativo": { amountCents: -1 },
      "valor acima de R$ 1.000.000,00": { amountCents: MAX + 1 },
      "valor com centavos fracionados": { amountCents: 10.5 },
      "valor como texto": { amountCents: "15000" },
      "valor nulo": { amountCents: null },
      "tipo desconhecido": { kind: "TRANSFER" },
      "data impossivel": { occurredOn: "2030-02-30" },
      "data fora do formato": { occurredOn: "04/03/2030" },
      "data muito antiga": { occurredOn: "1999-12-31" },
      "data muito distante": { occurredOn: "2101-01-01" },
      "categoria vazia": { category: "   " },
      "categoria com 41 caracteres": { category: "a".repeat(41) },
      "categoria com quebra de linha": { category: "Mat\nerial" },
      "descricao com 141 caracteres": { description: "a".repeat(141) },
      "descricao com caractere de controle": { description: "x\u0007" },
      "marketing em ganho": { kind: "INCOME", marketing: true },
      "marketing que nao e booleano": { marketing: "sim" },
      "appointmentId (so o valor da consulta liga)": { appointmentId: "00000000-0000-4000-8000-000000000000" },
      createdByStaffId: { createdByStaffId: "00000000-0000-4000-8000-000000000000" },
      "campo desconhecido": { status: "PAID" },
    };
    for (const [label, change] of Object.entries(invalid)) {
      it(`422: ${label}`, async () => {
        const res = await create(change);
        expect(res.status).toBe(422);
        expect(res.body.error.code).toBe("VALIDATION_ERROR");
        expect(res.body.error.details.every((d) => "field" in d && "message" in d)).toBe(true);
        expect(await prisma.financeEntry.count()).toBe(0);
      });
    }

    it("422 quando falta campo obrigatorio", async () => {
      for (const field of ["kind", "amountCents", "occurredOn", "category"]) {
        const { [field]: _omitted, ...rest } = entryBody();
        expect((await ctx.asOwner.post(`${FIN}/entries`, rest)).status, field).toBe(422);
      }
    });
  });

  describe("lancamentos manuais: listar", () => {
    it("por mes, com tipo opcional, ordenados da data mais recente para a mais antiga", async () => {
      const a = (await create({ occurredOn: "2030-03-01", category: "A" })).body.data.entry;
      const b = (await create({ occurredOn: "2030-03-31", kind: "INCOME", category: "B" })).body.data.entry;
      const c = (await create({ occurredOn: "2030-03-15", category: "C" })).body.data.entry;
      await create({ occurredOn: "2030-02-28", category: "fora" });
      await create({ occurredOn: "2030-04-01", category: "fora" });

      const all = await ctx.asOwner.get(`${FIN}/entries?month=2030-03`);
      expect(all.status).toBe(200);
      expect(all.body.data.entries.map((e) => e.id)).toEqual([b.id, c.id, a.id]);
      expect(all.body.data.nextCursor).toBeNull();

      const incomes = await ctx.asOwner.get(`${FIN}/entries?month=2030-03&kind=INCOME`);
      expect(incomes.body.data.entries.map((e) => e.id)).toEqual([b.id]);
      const expenses = await ctx.asOwner.get(`${FIN}/entries?month=2030-03&kind=EXPENSE`);
      expect(expenses.body.data.entries.map((e) => e.id)).toEqual([c.id, a.id]);
    });

    it("pagina de 50 em 50 com cursor, sem repetir nem perder", async () => {
      await prisma.financeEntry.createMany({
        data: Array.from({ length: 55 }, (_, i) => ({
          kind: "EXPENSE",
          amountCents: 100 + i,
          occurredOn: new Date(`2030-03-${String((i % 28) + 1).padStart(2, "0")}T00:00:00Z`),
          category: "Lote",
          createdByStaffId: ctx.staff.owner.id,
        })),
      });

      const first = await ctx.asOwner.get(`${FIN}/entries?month=2030-03`);
      expect(first.body.data.entries).toHaveLength(50);
      expect(typeof first.body.data.nextCursor).toBe("string");
      const second = await ctx.asOwner.get(`${FIN}/entries?month=2030-03&cursor=${first.body.data.nextCursor}`);
      expect(second.body.data.entries).toHaveLength(5);
      expect(second.body.data.nextCursor).toBeNull();

      const ids = [...first.body.data.entries, ...second.body.data.entries].map((e) => e.id);
      expect(new Set(ids).size).toBe(55);
    });

    it("422 para mes ausente ou invalido, cursor invalido, tipo desconhecido e campo extra", async () => {
      for (const query of ["", "month=2030-13", "month=2030-3", "month=marco", "month=2030-03&kind=X", "month=2030-03&cursor=lixo", "month=2030-03&x=1"]) {
        expect((await ctx.asOwner.get(`${FIN}/entries?${query}`)).status, query).toBe(422);
      }
    });

    it("mostra o ganho ligado a consulta com o resumo da consulta (procedimento e paciente)", async () => {
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      await ctx.asOwner.put(`${FIN}/appointments/${row.id}/income`, { amountCents: 25000 });

      const res = await ctx.asOwner.get(`${FIN}/entries?month=2030-03`);
      expect(res.body.data.entries[0]).toMatchObject({
        kind: "INCOME",
        amountCents: 25000,
        category: null,
        appointment: { id: row.id, serviceName: "Procedimento curto", patientName: "Maria Paciente", startsAt: row.startsAt.toISOString() },
      });
    });

    it("categorias ja usadas, sem repetir, em ordem, sem as vazias (ganho de consulta)", async () => {
      await create({ category: "Material" });
      await create({ category: "Aluguel" });
      await create({ category: "Material" });
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      await ctx.asOwner.put(`${FIN}/appointments/${row.id}/income`, { amountCents: 100 });

      const res = await ctx.asOwner.get(`${FIN}/categories`);
      expect(res.body.data).toEqual({ categories: ["Aluguel", "Material"] });
    });
  });

  describe("lancamentos manuais: editar e apagar", () => {
    it("PATCH parcial: so muda o que foi enviado e atualiza updatedAt", async () => {
      const created = (await create({ description: "Antes", marketing: true, category: "Anuncios" })).body.data.entry;
      ctx.clock.advance(60_000);

      const res = await ctx.asOwner.patch(`${FIN}/entries/${created.id}`, { amountCents: 20000 });

      expect(res.status).toBe(200);
      expect(res.body.data.entry).toMatchObject({
        id: created.id,
        amountCents: 20000,
        category: "Anuncios",
        description: "Antes",
        marketing: true,
        occurredOn: "2030-03-04",
        createdAt: created.createdAt,
        updatedAt: ctx.clock().toISOString(),
      });
    });

    it("PATCH de cada campo, inclusive limpar a descricao com null", async () => {
      const created = (await create({ description: "Antes" })).body.data.entry;
      const patch = (body) => ctx.asOwner.patch(`${FIN}/entries/${created.id}`, body);

      expect((await patch({ occurredOn: "2030-03-20" })).body.data.entry.occurredOn).toBe("2030-03-20");
      expect((await patch({ category: " Aluguel " })).body.data.entry.category).toBe("Aluguel");
      expect((await patch({ description: null })).body.data.entry.description).toBeNull();
      expect((await patch({ description: "Nova" })).body.data.entry.description).toBe("Nova");
      expect((await patch({ kind: "INCOME" })).body.data.entry.kind).toBe("INCOME");
    });

    it("gasto de divulgacao so em gasto: virar ganho com marketing ligado da 422; desligando junto, passa", async () => {
      const marketing = (await create({ marketing: true, category: "Anuncios" })).body.data.entry;

      const blocked = await ctx.asOwner.patch(`${FIN}/entries/${marketing.id}`, { kind: "INCOME" });
      expect(blocked.status).toBe(422);
      expect(blocked.body.error.details).toEqual([expect.objectContaining({ field: "marketing" })]);
      expect((await dbEntry(marketing.id)).kind).toBe("EXPENSE");

      const ok = await ctx.asOwner.patch(`${FIN}/entries/${marketing.id}`, { kind: "INCOME", marketing: false });
      expect(ok.body.data.entry).toMatchObject({ kind: "INCOME", marketing: false });

      const income = (await create({ kind: "INCOME" })).body.data.entry;
      expect((await ctx.asOwner.patch(`${FIN}/entries/${income.id}`, { marketing: true })).status).toBe(422);
    });

    it("422 para corpo vazio, campo desconhecido (inclusive appointmentId) e valores invalidos", async () => {
      const created = (await create()).body.data.entry;
      for (const body of [{}, { appointmentId: "00000000-0000-4000-8000-000000000000" }, { amountCents: 0 }, { amountCents: MAX + 1 }, { category: "" }, { occurredOn: "2030-02-30" }, { createdByStaffId: ctx.staff.owner.id }]) {
        expect((await ctx.asOwner.patch(`${FIN}/entries/${created.id}`, body)).status, JSON.stringify(body)).toBe(422);
      }
    });

    it("404 para lancamento inexistente e 422 para id malformado", async () => {
      expect((await ctx.asOwner.patch(`${FIN}/entries/00000000-0000-4000-8000-000000000000`, { amountCents: 1 })).status).toBe(404);
      expect((await ctx.asOwner.patch(`${FIN}/entries/nao-e-uuid`, { amountCents: 1 })).status).toBe(422);
      expect((await ctx.asOwner.delete(`${FIN}/entries/00000000-0000-4000-8000-000000000000`)).status).toBe(404);
    });

    it("auditoria do PATCH: so os nomes dos campos, nunca os valores", async () => {
      const created = (await create()).body.data.entry;
      await ctx.asOwner.patch(`${FIN}/entries/${created.id}`, { amountCents: 987654, description: "Segredo da Maria" });

      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "finance.entry_updated" } });
      expect(JSON.parse(audit.details)).toEqual({ fields: ["amountCents", "description"] });
      expect(audit.details).not.toMatch(/987654|Maria/);
    });

    it("DELETE: 204, o lancamento some (exclusao de verdade) e a auditoria registra so o tipo", async () => {
      const created = (await create({ kind: "INCOME", category: "X" })).body.data.entry;
      expect((await ctx.asOwner.delete(`${FIN}/entries/${created.id}`)).status).toBe(204);

      expect(await prisma.financeEntry.count()).toBe(0);
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "finance.entry_deleted" } });
      expect(JSON.parse(audit.details)).toEqual({ kind: "INCOME" });
      expect((await ctx.asOwner.delete(`${FIN}/entries/${created.id}`)).status).toBe(404);
    });

    it("ganho ligado a consulta: PATCH e DELETE dao 409 LINKED_TO_APPOINTMENT e nada muda", async () => {
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      const put = await ctx.asOwner.put(`${FIN}/appointments/${row.id}/income`, { amountCents: 25000 });
      const entryId = put.body.data.entry.id;

      const patch = await ctx.asOwner.patch(`${FIN}/entries/${entryId}`, { amountCents: 1 });
      const remove = await ctx.asOwner.delete(`${FIN}/entries/${entryId}`);

      expect(patch.status).toBe(409);
      expect(patch.body.error.code).toBe("LINKED_TO_APPOINTMENT");
      expect(remove.status).toBe(409);
      expect((await dbEntry(entryId)).amountCents).toBe(25000);
    });
  });

  describe("valor da consulta (PUT /finance/appointments/:id/income)", () => {
    const put = (id, body, who = ctx.asOwner) => who.put(`${FIN}/appointments/${id}/income`, body);

    it("CONFIRMED depois do inicio: conclui e grava o ganho ligado, numa transacao so", async () => {
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });

      const res = await put(row.id, { amountCents: 25000 });

      expect(res.status).toBe(200);
      expect(res.body.data.appointment).toMatchObject({ id: row.id, status: "COMPLETED", patient: { type: "ACCOUNT", name: "Maria Paciente" } });
      expect(res.body.data.entry).toMatchObject({
        kind: "INCOME",
        amountCents: 25000,
        category: null,
        description: null,
        marketing: false,
        occurredOn: "2030-03-04",
        appointment: { id: row.id, serviceName: "Procedimento curto", patientName: "Maria Paciente" },
      });
      expect((await prisma.appointment.findUniqueOrThrow({ where: { id: row.id } })).status).toBe("COMPLETED");
      expect(await prisma.financeEntry.count({ where: { appointmentId: row.id } })).toBe(1);
    });

    it("audita a conclusao e o valor (sem o valor): appointment.completed e finance.income_reported", async () => {
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      await put(row.id, { amountCents: 987654 });

      const completed = await prisma.auditLog.findFirstOrThrow({ where: { action: "appointment.completed" } });
      const reported = await prisma.auditLog.findFirstOrThrow({ where: { action: "finance.income_reported" } });
      expect(JSON.parse(completed.details)).toEqual({ from: "CONFIRMED", to: "COMPLETED" });
      expect(JSON.parse(reported.details)).toEqual({ from: "CONFIRMED", to: "COMPLETED", corrected: false });
      expect(reported).toMatchObject({ entityId: row.id, entityType: "appointment", actorStaffId: ctx.staff.owner.id });
      expect(completed.details + reported.details).not.toContain("987654");
    });

    it("a data padrao e o DIA LOCAL da consulta (23:30 em Fortaleza ainda e o mesmo dia, nao o dia seguinte em UTC)", async () => {
      // Domingo 23:00 em Fortaleza = 02:00 UTC de segunda: a data UTC seria 2030-03-04.
      const row = await insertAppointment(ctx, { startsAt: at("2030-03-03", "23:00"), status: "CONFIRMED" });
      const res = await put(row.id, { amountCents: 100 });
      expect(res.body.data.entry.occurredOn).toBe("2030-03-03");
    });

    it("occurredOn enviado vale; ele nao precisa ser o dia da consulta", async () => {
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      const res = await put(row.id, { amountCents: 100, occurredOn: "2030-03-10" });
      expect(res.body.data.entry.occurredOn).toBe("2030-03-10");
    });

    it("aceita 0 (sem cobranca): fica registrado e a consulta deixa de aparecer em 'sem valor'", async () => {
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      const res = await put(row.id, { amountCents: 0 });

      expect(res.status).toBe(200);
      expect(res.body.data.entry.amountCents).toBe(0);
      const missing = await ctx.asOwner.get(`${FIN}/appointments/missing-income`);
      expect(missing.body.data.appointments).toEqual([]);
    });

    it("COMPLETED sem valor (a recepcao marcou 'compareceu'): cria o ganho sem mudar o estado", async () => {
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      await ctx.asReception.post(`/api/admin/appointments/${row.id}/complete`);

      const res = await put(row.id, { amountCents: 18000 });

      expect(res.status).toBe(200);
      expect(res.body.data.entry.amountCents).toBe(18000);
      const reported = await prisma.auditLog.findFirstOrThrow({ where: { action: "finance.income_reported" } });
      expect(JSON.parse(reported.details)).toEqual({ from: "COMPLETED", to: "COMPLETED", corrected: false });
    });

    it("COMPLETED com valor: corrige (idempotente: repetir da o mesmo resultado, uma linha so)", async () => {
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      const first = await put(row.id, { amountCents: 10000, occurredOn: "2030-03-09" });
      ctx.clock.advance(60_000);
      const fixed = await put(row.id, { amountCents: 12000 });
      const again = await put(row.id, { amountCents: 12000 });

      expect(fixed.status).toBe(200);
      expect(fixed.body.data.entry).toMatchObject({ id: first.body.data.entry.id, amountCents: 12000, occurredOn: "2030-03-09" });
      expect(again.body.data.entry).toEqual(fixed.body.data.entry);
      expect(await prisma.financeEntry.count()).toBe(1);
      const corrections = await prisma.auditLog.findMany({ where: { action: "finance.income_reported" }, orderBy: { createdAt: "asc" } });
      expect(corrections.map((a) => JSON.parse(a.details).corrected)).toEqual([false, true, true]);
    });

    it("dois PUT ao mesmo tempo: uma linha so", async () => {
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      const results = await Promise.all([put(row.id, { amountCents: 100 }), put(row.id, { amountCents: 200 })]);

      expect(results.map((r) => r.status)).toEqual([200, 200]);
      expect(await prisma.financeEntry.count({ where: { appointmentId: row.id } })).toBe(1);
      expect(await prisma.auditLog.count({ where: { action: "appointment.completed" } })).toBe(1);
    });

    it("o valor espera pela trava da linha da consulta antes de ler o estado", async () => {
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      const lock = await holdAppointmentLock(row.id);
      let pending;
      try {
        pending = put(row.id, { amountCents: 100 }).then((res) => res);
        expect(await stillPending(pending)).toBe(true);
        expect(await prisma.financeEntry.count()).toBe(0);
      } finally {
        await lock.release();
      }
      expect((await pending).status).toBe(200);
    });

    it("o valor ao mesmo tempo que a recepcao marca 'compareceu': termina COMPLETED com um ganho", async () => {
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      const [income, complete] = await Promise.all([
        put(row.id, { amountCents: 100 }),
        ctx.asReception.post(`/api/admin/appointments/${row.id}/complete`),
      ]);

      expect(income.status).toBe(200);
      expect([200, 409]).toContain(complete.status);
      expect((await prisma.appointment.findUniqueOrThrow({ where: { id: row.id } })).status).toBe("COMPLETED");
      expect(await prisma.financeEntry.count({ where: { appointmentId: row.id } })).toBe(1);
    });

    it("antes do inicio: 409 OUTCOME_TOO_EARLY, sem mudar nada", async () => {
      const row = await insertAppointment(ctx, { startsAt: FUTURE(), status: "CONFIRMED" });
      const res = await put(row.id, { amountCents: 100 });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("OUTCOME_TOO_EARLY");
      expect((await prisma.appointment.findUniqueOrThrow({ where: { id: row.id } })).status).toBe("CONFIRMED");
      expect(await prisma.financeEntry.count()).toBe(0);
    });

    it("outro estado (pedido, aguardando aprovacao, falta, cancelada, recusada): 409 INVALID_TRANSITION", async () => {
      for (const status of ["REQUESTED", "PENDING_APPROVAL", "NO_SHOW", "CANCELLED", "DECLINED"]) {
        const row = await insertAppointment(ctx, { startsAt: PAST(), status });
        const res = await put(row.id, { amountCents: 100 });
        expect(res.status, status).toBe(409);
        expect(res.body.error.code).toBe("INVALID_TRANSITION");
      }
      expect(await prisma.financeEntry.count()).toBe(0);
    });

    it("consulta de paciente sem conta (registrada por fora) tambem recebe o valor", async () => {
      const row = await insertGuest(ctx, { startsAt: PAST(), status: "CONFIRMED", name: "Avulso Fulano" });
      const res = await put(row.id, { amountCents: 5000 });
      expect(res.body.data.entry.appointment.patientName).toBe("Avulso Fulano");
    });

    it("reabrir apaga o ganho; informar de novo cria outro, numa consulta que voltou a CONFIRMED", async () => {
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      await put(row.id, { amountCents: 100 });
      await ctx.asOwner.post(`/api/admin/appointments/${row.id}/reopen`);
      expect(await prisma.financeEntry.count()).toBe(0);

      const again = await put(row.id, { amountCents: 300 });
      expect(again.status).toBe(200);
      expect(again.body.data.entry.amountCents).toBe(300);
    });

    it("a resposta traz a consulta no formato da agenda, com as acoes de quem pode corrigir", async () => {
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      const res = await put(row.id, { amountCents: 100 });
      expect(res.body.data.appointment.allowedActions).toEqual(["reopen", "reportIncome"]);
      expect(Object.keys(res.body.data.appointment).sort()).toEqual(
        ["allowedActions", "createdAt", "createdBy", "endsAt", "faceRegions", "faceRegionsDeferred", "id", "patient", "professional", "service", "source", "startsAt", "status"].sort(),
      );
    });

    it("404 se a consulta nao existe; 422 para valor invalido ou campo a mais", async () => {
      expect((await put("00000000-0000-4000-8000-000000000000", { amountCents: 1 })).status).toBe(404);
      expect((await put("nao-e-uuid", { amountCents: 1 })).status).toBe(422);
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      for (const body of [{}, { amountCents: -1 }, { amountCents: 1.5 }, { amountCents: "100" }, { amountCents: MAX + 1 }, { amountCents: 1, occurredOn: "2030-02-30" }, { amountCents: 1, kind: "EXPENSE" }, { amountCents: 1, marketing: true }]) {
        expect((await put(row.id, body)).status, JSON.stringify(body)).toBe(422);
      }
      expect((await prisma.appointment.findUniqueOrThrow({ where: { id: row.id } })).status).toBe("CONFIRMED");
    });

    it("o valor maximo da consulta tambem e R$ 1.000.000,00", async () => {
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      expect((await put(row.id, { amountCents: MAX })).status).toBe(200);
    });
  });

  describe("GET /finance/appointments/:id/income", () => {
    it("sem ganho e sem preco cadastrado: entry nulo e sugestao nula (o campo vem vazio)", async () => {
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      const res = await ctx.asOwner.get(`${FIN}/appointments/${row.id}/income`);
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({
        appointmentId: row.id,
        entry: null,
        suggestedAmountCents: null,
        suggestion: { source: null, regions: [], regionsWithoutPrice: 0 },
      });
    });

    it("a sugestao e o preco cadastrado do procedimento; depois do valor, traz o lancamento", async () => {
      await prisma.service.update({ where: { id: ctx.clinic.short.id }, data: { priceCents: 35000 } });
      const row = await insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED" });
      expect((await ctx.asOwner.get(`${FIN}/appointments/${row.id}/income`)).body.data.suggestedAmountCents).toBe(35000);

      await ctx.asOwner.put(`${FIN}/appointments/${row.id}/income`, { amountCents: 30000 });
      const after = await ctx.asOwner.get(`${FIN}/appointments/${row.id}/income`);
      expect(after.body.data.entry).toMatchObject({ amountCents: 30000 });
      expect(after.body.data.suggestedAmountCents).toBe(35000);
    });

    it("404 se a consulta nao existe; 422 se o id e malformado", async () => {
      expect((await ctx.asOwner.get(`${FIN}/appointments/00000000-0000-4000-8000-000000000000/income`)).status).toBe(404);
      expect((await ctx.asOwner.get(`${FIN}/appointments/nao-e-uuid/income`)).status).toBe(422);
    });
  });

  describe("GET /finance/appointments/missing-income", () => {
    it("lista so as realizadas sem ganho, no formato da agenda, da mais antiga para a mais nova", async () => {
      const older = await insertAppointment(ctx, { startsAt: new Date(NOW_MS - 2 * DAY), status: "COMPLETED" });
      const newer = await insertGuest(ctx, { startsAt: PAST(), status: "COMPLETED", name: "Avulso" });
      const paid = await insertAppointment(ctx, { startsAt: new Date(NOW_MS - 5 * HOUR), status: "COMPLETED" });
      await ctx.asOwner.put(`${FIN}/appointments/${paid.id}/income`, { amountCents: 100 });
      await insertAppointment(ctx, { startsAt: new Date(NOW_MS - 6 * HOUR), status: "CONFIRMED" });
      await insertAppointment(ctx, { startsAt: new Date(NOW_MS - 7 * HOUR), status: "NO_SHOW" });

      const res = await ctx.asOwner.get(`${FIN}/appointments/missing-income`);

      expect(res.status).toBe(200);
      expect(res.body.data.appointments.map((a) => a.id)).toEqual([older.id, newer.id]);
      expect(res.body.data.nextCursor).toBeNull();
      expect(res.body.data.appointments[1]).toMatchObject({
        status: "COMPLETED",
        patient: { type: "GUEST", name: "Avulso" },
        allowedActions: ["reopen", "reportIncome"],
      });
    });

    it("filtra pelo mes local da consulta (a virada a meia-noite local conta no mes certo)", async () => {
      const lastNight = await insertAppointment(ctx, { startsAt: at("2030-02-28", "23:00"), status: "COMPLETED" });
      const firstMorning = await insertAppointment(ctx, { startsAt: at("2030-03-01", "00:30"), status: "COMPLETED" });

      const feb = await ctx.asOwner.get(`${FIN}/appointments/missing-income?month=2030-02`);
      const mar = await ctx.asOwner.get(`${FIN}/appointments/missing-income?month=2030-03`);

      expect(feb.body.data.appointments.map((a) => a.id)).toEqual([lastNight.id]);
      expect(mar.body.data.appointments.map((a) => a.id)).toEqual([firstMorning.id]);
    });

    it("pagina de 50 em 50 com cursor", async () => {
      await prisma.appointment.createMany({
        data: Array.from({ length: 52 }, (_, i) => ({
          patientId: ctx.patient.id,
          professionalId: ctx.clinic.professional.id,
          serviceId: ctx.clinic.short.id,
          startsAt: new Date(NOW_MS - (60 + i) * HOUR),
          endsAt: new Date(NOW_MS - (59 + i) * HOUR),
          status: "COMPLETED",
        })),
      });

      const first = await ctx.asOwner.get(`${FIN}/appointments/missing-income`);
      expect(first.body.data.appointments).toHaveLength(50);
      const second = await ctx.asOwner.get(`${FIN}/appointments/missing-income?cursor=${first.body.data.nextCursor}`);
      expect(second.body.data.appointments).toHaveLength(2);
      expect(second.body.data.nextCursor).toBeNull();
      const ids = [...first.body.data.appointments, ...second.body.data.appointments].map((a) => a.id);
      expect(new Set(ids).size).toBe(52);
    });

    it("422 para mes invalido, cursor invalido e campo extra", async () => {
      for (const query of ["month=2030-13", "cursor=lixo", "x=1"]) {
        expect((await ctx.asOwner.get(`${FIN}/appointments/missing-income?${query}`)).status, query).toBe(422);
      }
    });
  });
});
