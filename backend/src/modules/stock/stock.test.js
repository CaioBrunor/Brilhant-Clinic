import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { DAYS, HOUR, MONEY_KEY, allKeys, at, insertAppointment, setupAgenda } from "../../../test/agenda.js";
import { ADMIN_ORIGIN } from "../../../test/staff.js";

const STOCK = "/api/admin/stock";
const APPOINTMENTS = "/api/admin/appointments";
const FIN = "/api/admin/finance";
const GHOST = "00000000-0000-4000-8000-000000000000";
const PRICE_CANARY = 987653;
const PAST = () => new Date(at(DAYS.monday, "09:00").getTime() - 3 * HOUR);

describe("estoque com quantidade (/api/admin/stock)", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAgenda();
  });

  const create = (body = {}, who = ctx.asOwner) => who.post(`${STOCK}/items`, { name: "Resina", quantity: 10, ...body });
  const item = async (body = {}, who = ctx.asOwner) => (await create(body, who)).body.data.item;
  const restock = (id, body, who = ctx.asOwner) => who.post(`${STOCK}/items/${id}/restocks`, body);
  const correct = (id, body, who = ctx.asOwner) => who.post(`${STOCK}/items/${id}/corrections`, body);
  const movements = async (id, who = ctx.asOwner) => (await who.get(`${STOCK}/items/${id}/movements`)).body.data.movements;
  const row = (id) => prisma.stockItem.findUniqueOrThrow({ where: { id } });
  const quantityOf = async (id) => (await row(id)).quantity;
  const appointment = (service = ctx.clinic.short) => insertAppointment(ctx, { startsAt: PAST(), status: "CONFIRMED", service });
  const complete = (id, who = ctx.asOwner) => who.post(`${APPOINTMENTS}/${id}/complete`);
  const usage = (service, perAppointment) => ({ serviceId: service.id, perAppointment });
  // Produto vindo do estoque antigo: sem quantidade conferida.
  const legacyItem = (name = "Antigo") =>
    prisma.stockItem.create({ data: { name, createdByStaffId: ctx.staff.owner.id } });

  describe("acesso", () => {
    it("proprietaria e recepcao usam o estoque; anonimo recebe 401 em todas as rotas", async () => {
      for (const who of [ctx.asOwner, ctx.asReception]) {
        const created = await item({ name: `Item ${Math.random()}` }, who);
        expect((await who.get(`${STOCK}/items`)).status).toBe(200);
        expect((await who.patch(`${STOCK}/items/${created.id}`, { name: `Outro ${Math.random()}` })).status).toBe(200);
        expect((await restock(created.id, { quantity: 2 }, who)).status).toBe(201);
        expect((await correct(created.id, { quantity: 1, expectedQuantity: 12, reason: "COUNT" }, who)).status).toBe(201);
        expect((await who.get(`${STOCK}/items/${created.id}/movements`)).status).toBe(200);
      }
      const target = (await ctx.asOwner.get(`${STOCK}/items`)).body.data.items[0];
      for (const res of [
        await ctx.anonymous.get(`${STOCK}/items`),
        await ctx.anonymous.post(`${STOCK}/items`, { name: "X", quantity: 1 }),
        await ctx.anonymous.patch(`${STOCK}/items/${target.id}`, { name: "X" }),
        await ctx.anonymous.post(`${STOCK}/items/${target.id}/restocks`, { quantity: 1 }),
        await ctx.anonymous.post(`${STOCK}/items/${target.id}/corrections`, { quantity: 1, expectedQuantity: 1, reason: "COUNT" }),
        await ctx.anonymous.get(`${STOCK}/items/${target.id}/movements`),
      ]) {
        expect(res.status).toBe(401);
      }
    });

    it("as rotas antigas Acabou e Desfazer deixaram de existir (404)", async () => {
      const created = await item();
      const out = await ctx.asOwner.post(`${STOCK}/items/${created.id}/events`, { kind: "RAN_OUT" });
      const undo = await ctx.asOwner.delete(`${STOCK}/events/${GHOST}`);
      expect(out.status).toBe(404);
      expect(undo.status).toBe(404);
      expect(await prisma.stockEvent.count({ where: { kind: "RAN_OUT" } })).toBe(0);
    });

    it("sem a permissao stock.manage: 403 em todas as rotas, antes de validar o corpo", async () => {
      await prisma.staffPermissionGrant.deleteMany({ where: { staffUserId: ctx.staff.reception.id } });
      const created = await item();
      for (const res of [
        await ctx.asReception.get(`${STOCK}/items`),
        await ctx.asReception.post(`${STOCK}/items`, { lixo: 1 }),
        await ctx.asReception.patch(`${STOCK}/items/nao-e-uuid`, {}),
        await ctx.asReception.post(`${STOCK}/items/${created.id}/restocks`, { lixo: 1 }),
        await ctx.asReception.post(`${STOCK}/items/${created.id}/corrections`, {}),
        await ctx.asReception.get(`${STOCK}/items/${created.id}/movements`),
      ]) {
        expect(res.status).toBe(403);
      }
    });
  });

  describe("adicionar produto", () => {
    it("201: nome, unidade, quantidade, usos e valor (proprietaria); grava o movimento INITIAL e audita sem valor nem nome", async () => {
      const res = await create({
        name: "  Acido hialuronico  ",
        unit: "frasco",
        quantity: 50,
        unitPriceCents: 45000,
        usage: [usage(ctx.clinic.short, 2)],
      });

      expect(res.status).toBe(201);
      expect(res.body.data.item).toEqual({
        id: expect.any(String),
        name: "Acido hialuronico",
        unit: "frasco",
        quantity: 50,
        quantityKnown: true,
        active: true,
        hasMovements: false,
        status: "IN_STOCK",
        usage: [{ serviceId: ctx.clinic.short.id, serviceName: "Procedimento curto", perAppointment: 2 }],
        unitPriceCents: 45000,
      });
      const saved = await row(res.body.data.item.id);
      expect(saved).toMatchObject({ quantity: 50, quantityKnown: true, unitPriceCents: 45000, unit: "frasco" });
      expect(await movements(saved.id)).toEqual([
        { id: expect.any(String), kind: "INITIAL", delta: 50, balanceAfter: 50, shortfall: null, occurredAt: ctx.clock().toISOString(), serviceName: null, reason: null },
      ]);

      const [audit] = await prisma.auditLog.findMany({ where: { action: "stock.item_created" } });
      expect(JSON.parse(audit.details)).toEqual({ quantity: 50, unit: "frasco", usage: 1, priced: true });
      expect(audit.details).not.toMatch(/45000|hialuronico/i);
    });

    it("padroes: unidade 'unidade', sem usos e sem valor; quantidade 0 e aceita (status OUT)", async () => {
      const res = await create({ quantity: 0 });
      expect(res.status).toBe(201);
      expect(res.body.data.item).toMatchObject({ unit: "unidade", quantity: 0, status: "OUT", usage: [], unitPriceCents: null });
    });

    it("a recepcao cria sem valor: a resposta nem tem a chave unitPriceCents", async () => {
      const res = await create({ name: "Luvas", unit: "caixa" }, ctx.asReception);
      expect(res.status).toBe(201);
      expect("unitPriceCents" in res.body.data.item).toBe(false);
      expect(await row(res.body.data.item.id)).toMatchObject({ unitPriceCents: null });
    });

    it("a recepcao mandando valor recebe 403 e nada e gravado", async () => {
      const res = await create({ name: "Luvas", unitPriceCents: 100 }, ctx.asReception);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("FORBIDDEN");
      expect(await prisma.stockItem.count()).toBe(0);
    });

    it("nome repetido (sem diferenciar maiusculas nem acentos): 409 STOCK_ITEM_EXISTS", async () => {
      await create();
      for (const name of ["Resina", "RESINA", "resina ", "Résina"]) {
        const res = await create({ name });
        expect(res.status, name).toBe(409);
        expect(res.body.error.code).toBe("STOCK_ITEM_EXISTS");
      }
      expect(await prisma.stockItem.count()).toBe(1);
    });

    it("422: quantidade ausente, negativa, fracionada ou acima de 99.999; unidade fora da lista; campo a mais", async () => {
      const bad = [
        { quantity: undefined },
        { quantity: -1 },
        { quantity: 1.5 },
        { quantity: "5" },
        { quantity: 100000 },
        { unit: "litro" },
        { unit: "Frasco" },
        { name: "   " },
        { name: "a".repeat(81) },
        { name: "Linha\nDois" },
        { unitPriceCents: 0 },
        { unitPriceCents: 100_000_001 },
        { unitPriceCents: 1.5 },
        { supplier: "X" },
        { priceCents: 100 },
      ];
      for (const overrides of bad) {
        expect((await create(overrides)).status, JSON.stringify(overrides)).toBe(422);
      }
      expect((await create({ quantity: 99999, name: "a".repeat(80) })).status).toBe(201);
      expect(await prisma.stockItem.count()).toBe(1);
    });

    it("usos: ate 30, sem repetir, 1 a 999 por atendimento; procedimento inexistente ou inativo da 422", async () => {
      const dup = await create({ usage: [usage(ctx.clinic.short, 1), usage(ctx.clinic.short, 2)] });
      expect(dup.status).toBe(422);
      expect((await create({ usage: [usage(ctx.clinic.short, 0)] })).status).toBe(422);
      expect((await create({ usage: [usage(ctx.clinic.short, 1000)] })).status).toBe(422);
      expect((await create({ usage: [{ serviceId: GHOST, perAppointment: 1 }] })).status).toBe(422);
      expect((await create({ usage: [{ serviceId: ctx.clinic.short.id, perAppointment: 1, extra: 1 }] })).status).toBe(422);
      await prisma.service.update({ where: { id: ctx.clinic.long.id }, data: { active: false } });
      const inactive = await create({ usage: [usage(ctx.clinic.long, 1)] });
      expect(inactive.status).toBe(422);
      expect(inactive.body.error.details[0].field).toBe("usage");
      expect(await prisma.stockItem.count()).toBe(0);
      expect((await create({ usage: [usage(ctx.clinic.short, 999)] })).status).toBe(201);
    });
  });

  describe("listar", () => {
    it("por nome; o desativado some, includeInactive devolve tudo; parametro invalido da 422", async () => {
      const resin = await item({ name: "Resina" });
      await item({ name: "Luvas" });
      await ctx.asOwner.patch(`${STOCK}/items/${resin.id}`, { active: false });

      const names = async (query = "") => (await ctx.asOwner.get(`${STOCK}/items${query}`)).body.data.items.map((i) => i.name);
      expect(await names()).toEqual(["Luvas"]);
      expect(await names("?includeInactive=true")).toEqual(["Luvas", "Resina"]);
      expect((await ctx.asOwner.get(`${STOCK}/items?includeInactive=talvez`)).status).toBe(422);
      expect((await ctx.asOwner.get(`${STOCK}/items?x=1`)).status).toBe(422);
    });

    it("produto vindo do estoque antigo: status CHECK e quantityKnown falso", async () => {
      await legacyItem();
      const [listed] = (await ctx.asOwner.get(`${STOCK}/items`)).body.data.items;
      expect(listed).toMatchObject({ name: "Antigo", quantity: 0, unit: "unidade", quantityKnown: false, status: "CHECK" });
    });
  });

  describe("editar produto (PATCH)", () => {
    it("muda nome, unidade, valor e usos (o conjunto inteiro); a quantidade nao muda", async () => {
      const created = await item({ quantity: 7, usage: [usage(ctx.clinic.short, 1)] });

      const res = await ctx.asOwner.patch(`${STOCK}/items/${created.id}`, {
        name: "Resina nova",
        unit: "tubo",
        unitPriceCents: 1234,
        usage: [usage(ctx.clinic.long, 3)],
      });

      expect(res.status).toBe(200);
      expect(res.body.data.item).toMatchObject({
        name: "Resina nova",
        unit: "tubo",
        quantity: 7,
        unitPriceCents: 1234,
        usage: [{ serviceId: ctx.clinic.long.id, serviceName: "Procedimento longo", perAppointment: 3 }],
      });
      const [audit] = await prisma.auditLog.findMany({ where: { action: "stock.item_updated" } });
      expect(JSON.parse(audit.details).fields.sort()).toEqual(["name", "unit", "unitPriceCents", "usage"]);
      expect(audit.details).not.toMatch(/1234|Resina/);
    });

    it("quantity no PATCH da 422 (so repor ou corrigir); valor vazio limpa; 422 sem campo ou campo desconhecido", async () => {
      const created = await item({ unitPriceCents: 500 });
      expect((await ctx.asOwner.patch(`${STOCK}/items/${created.id}`, { quantity: 3 })).status).toBe(422);
      expect(await quantityOf(created.id)).toBe(10);
      expect((await ctx.asOwner.patch(`${STOCK}/items/${created.id}`, {})).status).toBe(422);
      expect((await ctx.asOwner.patch(`${STOCK}/items/${created.id}`, { supplier: "X" })).status).toBe(422);

      const cleared = await ctx.asOwner.patch(`${STOCK}/items/${created.id}`, { unitPriceCents: null });
      expect(cleared.body.data.item.unitPriceCents).toBeNull();
    });

    it("recepcao: editar nome pode; mandar valor (ate null) da 403; usos pode", async () => {
      const created = await item();
      expect((await ctx.asReception.patch(`${STOCK}/items/${created.id}`, { name: "Nome da recepcao" })).status).toBe(200);
      expect((await ctx.asReception.patch(`${STOCK}/items/${created.id}`, { unitPriceCents: 10 })).status).toBe(403);
      expect((await ctx.asReception.patch(`${STOCK}/items/${created.id}`, { unitPriceCents: null })).status).toBe(403);
      expect((await ctx.asReception.patch(`${STOCK}/items/${created.id}`, { usage: [usage(ctx.clinic.short, 1)] })).status).toBe(200);
      expect(await row(created.id)).toMatchObject({ unitPriceCents: null, name: "Nome da recepcao" });
    });

    it("nome repetido da 409; 404 se nao existe; usos de procedimento inativo da 422", async () => {
      const resin = await item({ name: "Resina" });
      const gloves = await item({ name: "Luvas" });
      expect((await ctx.asOwner.patch(`${STOCK}/items/${gloves.id}`, { name: "RESINA" })).status).toBe(409);
      expect((await ctx.asOwner.patch(`${STOCK}/items/${GHOST}`, { name: "Nada" })).status).toBe(404);
      await prisma.service.update({ where: { id: ctx.clinic.short.id }, data: { active: false } });
      expect((await ctx.asOwner.patch(`${STOCK}/items/${resin.id}`, { usage: [usage(ctx.clinic.short, 1)] })).status).toBe(422);
    });

    it("uso de procedimento que ja ficou inativo: o PATCH aceita se vier igual; inativo novo ou com outra quantidade da 422", async () => {
      const created = await item({ usage: [usage(ctx.clinic.short, 2), usage(ctx.clinic.long, 1)] });
      await prisma.service.update({ where: { id: ctx.clinic.long.id }, data: { active: false } });

      // O painel reenvia o conjunto inteiro, com o uso inativo exatamente como estava: nao apaga.
      const kept = await ctx.asOwner.patch(`${STOCK}/items/${created.id}`, {
        usage: [usage(ctx.clinic.short, 5), usage(ctx.clinic.long, 1)],
      });
      expect(kept.status).toBe(200);
      expect(kept.body.data.item.usage.map((u) => [u.serviceName, u.perAppointment]).sort()).toEqual([
        ["Procedimento curto", 5],
        ["Procedimento longo", 1],
      ]);

      // Outra quantidade no uso inativo: 422 (so o que nao mudou e aceito).
      const changed = await ctx.asOwner.patch(`${STOCK}/items/${created.id}`, { usage: [usage(ctx.clinic.long, 9)] });
      expect(changed.status).toBe(422);

      // Inativo NOVO em outro produto: 422.
      const other = await item({ name: "Outro" });
      expect((await ctx.asOwner.patch(`${STOCK}/items/${other.id}`, { usage: [usage(ctx.clinic.long, 1)] })).status).toBe(422);

      // Contrato do painel: `usage` troca so os usos de procedimentos ATIVOS; o uso inativo ja gravado
      // continua la, mesmo que o corpo nao o mencione.
      const onlyActive = await ctx.asOwner.patch(`${STOCK}/items/${created.id}`, { usage: [usage(ctx.clinic.short, 7)] });
      expect(onlyActive.status).toBe(200);
      expect(onlyActive.body.data.item.usage.map((u) => [u.serviceName, u.perAppointment]).sort()).toEqual([
        ["Procedimento curto", 7],
        ["Procedimento longo", 1],
      ]);
      const cleared = await ctx.asOwner.patch(`${STOCK}/items/${created.id}`, { usage: [] });
      expect(cleared.body.data.item.usage.map((u) => u.serviceName)).toEqual(["Procedimento longo"]);
    });

    it("desativar e restaurar gravam o valor novo de `active` na auditoria", async () => {
      const created = await item();
      await ctx.asOwner.patch(`${STOCK}/items/${created.id}`, { active: false });
      await ctx.asOwner.patch(`${STOCK}/items/${created.id}`, { active: true });
      const rows = await prisma.auditLog.findMany({ where: { action: "stock.item_updated" } });
      expect(rows.map((r) => JSON.parse(r.details))).toEqual(
        expect.arrayContaining([
          { fields: ["active"], active: false },
          { fields: ["active"], active: true },
        ]),
      );
    });
  });

  describe("repor (POST /items/:id/restocks)", () => {
    it("soma a quantidade, grava o movimento e audita so numeros", async () => {
      const created = await item({ quantity: 4 });
      ctx.clock.advance(1000);

      const res = await restock(created.id, { quantity: 6 });

      expect(res.status).toBe(201);
      expect(res.body.data.item.quantity).toBe(10);
      expect((await movements(created.id))[0]).toMatchObject({ kind: "RESTOCK", delta: 6, balanceAfter: 10 });
      const [audit] = await prisma.auditLog.findMany({ where: { action: "stock.restocked" } });
      expect(JSON.parse(audit.details)).toEqual({ quantity: 6, priceChanged: false });
    });

    it("passar de 99.999 no total da 422; 0, negativo e fracao tambem; nada muda", async () => {
      const created = await item({ quantity: 99990 });
      for (const quantity of [10, 0, -1, 1.5, "3"]) {
        expect((await restock(created.id, { quantity })).status, String(quantity)).toBe(422);
      }
      expect(await quantityOf(created.id)).toBe(99990);
      expect((await restock(created.id, { quantity: 9 })).status).toBe(201);
      expect(await quantityOf(created.id)).toBe(99999);
    });

    it("com novo valor (proprietaria) muda o valor unitario; a recepcao mandando valor recebe 403", async () => {
      const created = await item({ unitPriceCents: 100 });
      const res = await restock(created.id, { quantity: 1, unitPriceCents: 250 });
      expect(res.body.data.item.unitPriceCents).toBe(250);
      const [audit] = await prisma.auditLog.findMany({ where: { action: "stock.restocked" } });
      expect(JSON.parse(audit.details).priceChanged).toBe(true);

      const denied = await restock(created.id, { quantity: 1, unitPriceCents: 1 }, ctx.asReception);
      expect(denied.status).toBe(403);
      expect(await quantityOf(created.id)).toBe(11);
      expect((await row(created.id)).unitPriceCents).toBe(250);
    });

    it("produto removido: 409 STOCK_ITEM_INACTIVE; 404 se nao existe; 422 para campo a mais", async () => {
      const created = await item();
      expect((await restock(created.id, { quantity: 1, occurredAt: "2020-01-01" })).status).toBe(422);
      await ctx.asOwner.patch(`${STOCK}/items/${created.id}`, { active: false });
      const inactive = await restock(created.id, { quantity: 1 });
      expect(inactive.status).toBe(409);
      expect(inactive.body.error.code).toBe("STOCK_ITEM_INACTIVE");
      expect((await restock(GHOST, { quantity: 1 })).status).toBe(404);
    });

    it("a primeira reposicao de um produto do estoque antigo marca a quantidade como conferida", async () => {
      const old = await legacyItem();
      const res = await restock(old.id, { quantity: 5 });
      expect(res.body.data.item).toMatchObject({ quantity: 5, quantityKnown: true, status: "IN_STOCK" });
    });

    it("duas reposicoes ao mesmo tempo somam as duas (travas)", async () => {
      const created = await item({ quantity: 1 });
      const results = await Promise.all([restock(created.id, { quantity: 10 }), restock(created.id, { quantity: 20 }, ctx.asReception)]);
      expect(results.map((r) => r.status)).toEqual([201, 201]);
      expect(await quantityOf(created.id)).toBe(31);
    });
  });

  describe("corrigir quantidade (POST /items/:id/corrections)", () => {
    it("grava a quantidade certa, o motivo da lista e a diferenca no movimento", async () => {
      const created = await item({ quantity: 10 });
      ctx.clock.advance(1000);

      const res = await correct(created.id, { quantity: 7, expectedQuantity: 10, reason: "LOSS" });

      expect(res.status).toBe(201);
      expect(res.body.data.item.quantity).toBe(7);
      expect((await movements(created.id))[0]).toMatchObject({ kind: "CORRECTION", delta: -3, balanceAfter: 7, reason: "LOSS" });
      const [audit] = await prisma.auditLog.findMany({ where: { action: "stock.corrected" } });
      expect(JSON.parse(audit.details)).toEqual({ delta: -3, reason: "LOSS" });
    });

    it("aceita os quatro motivos; sem motivo ou fora da lista da 422 (sem texto livre)", async () => {
      const created = await item({ quantity: 10 });
      let expected = 10;
      for (const [index, reason] of ["COUNT", "LOSS", "DISCARD", "OTHER"].entries()) {
        const quantity = 9 - index;
        expect((await correct(created.id, { quantity, expectedQuantity: expected, reason })).status, reason).toBe(201);
        expected = quantity;
      }
      for (const body of [
        { quantity: 1, expectedQuantity: expected },
        { quantity: 1, expectedQuantity: expected, reason: "Perdi" },
        { quantity: 1, expectedQuantity: expected, reason: "COUNT", note: "texto" },
        { quantity: -1, expectedQuantity: expected, reason: "COUNT" },
        { quantity: 100000, expectedQuantity: expected, reason: "COUNT" },
        { quantity: 1, reason: "COUNT" },
      ]) {
        expect((await correct(created.id, body)).status, JSON.stringify(body)).toBe(422);
      }
    });

    it("quantidade igual a atual: 422; expectedQuantity velho (mudou desde que abriu): 409 STOCK_QUANTITY_CHANGED", async () => {
      const created = await item({ quantity: 10 });
      expect((await correct(created.id, { quantity: 10, expectedQuantity: 10, reason: "COUNT" })).status).toBe(422);

      await restock(created.id, { quantity: 5 });
      const stale = await correct(created.id, { quantity: 3, expectedQuantity: 10, reason: "COUNT" });
      expect(stale.status).toBe(409);
      expect(stale.body.error.code).toBe("STOCK_QUANTITY_CHANGED");
      expect(await quantityOf(created.id)).toBe(15);
    });

    it("um consumo no meio tambem invalida a correcao (409)", async () => {
      const created = await item({ quantity: 10, usage: [usage(ctx.clinic.short, 2)] });
      const row1 = await appointment();
      await complete(row1.id);

      const stale = await correct(created.id, { quantity: 9, expectedQuantity: 10, reason: "COUNT" });
      expect(stale.status).toBe(409);
      expect(stale.body.error.code).toBe("STOCK_QUANTITY_CHANGED");
    });

    it("produto do estoque antigo aceita 0 e a mesma quantidade e fica conferido (sem 422 por 'igual')", async () => {
      const old = await legacyItem("Antigo zero");
      const res = await correct(old.id, { quantity: 0, expectedQuantity: 0, reason: "COUNT" });
      expect(res.status).toBe(201);
      expect(res.body.data.item).toMatchObject({ quantity: 0, quantityKnown: true, status: "OUT" });
      // Agora conferido: igual a atual volta a ser 422.
      expect((await correct(old.id, { quantity: 0, expectedQuantity: 0, reason: "COUNT" })).status).toBe(422);
    });

    it("produto removido: 409 STOCK_ITEM_INACTIVE; 404 se nao existe", async () => {
      const created = await item();
      await ctx.asOwner.patch(`${STOCK}/items/${created.id}`, { active: false });
      const res = await correct(created.id, { quantity: 1, expectedQuantity: 10, reason: "COUNT" });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("STOCK_ITEM_INACTIVE");
      expect((await correct(GHOST, { quantity: 1, expectedQuantity: 1, reason: "COUNT" })).status).toBe(404);
    });
  });

  describe("historico (GET /items/:id/movements)", () => {
    it("os 30 mais recentes, mais novos primeiro; 404 se o produto nao existe; 422 se o id e malformado", async () => {
      const created = await item({ quantity: 1 });
      for (let index = 0; index < 32; index += 1) {
        ctx.clock.advance(1000);
        await restock(created.id, { quantity: 1 });
      }

      const list = await movements(created.id);

      expect(list).toHaveLength(30);
      expect(list[0].balanceAfter).toBe(33);
      expect(list[29].balanceAfter).toBe(4);
      expect(new Date(list[0].occurredAt) > new Date(list[1].occurredAt)).toBe(true);
      expect((await ctx.asOwner.get(`${STOCK}/items/${GHOST}/movements`)).status).toBe(404);
      expect((await ctx.asOwner.get(`${STOCK}/items/nao-e-uuid/movements`)).status).toBe(422);
    });

    it("consumo com o nome do procedimento e a falta; nunca paciente, consulta, telefone nem valor", async () => {
      const created = await item({ quantity: 1, unitPriceCents: 777, usage: [usage(ctx.clinic.short, 3)] });
      const consulta = await appointment();
      ctx.clock.advance(1000);
      await complete(consulta.id);

      const body = (await ctx.asReception.get(`${STOCK}/items/${created.id}/movements`)).body;

      expect(body.data.movements[0]).toEqual({
        id: expect.any(String),
        kind: "CONSUMPTION",
        delta: -1,
        balanceAfter: 0,
        shortfall: 2,
        occurredAt: ctx.clock().toISOString(),
        serviceName: "Procedimento curto",
        reason: null,
      });
      const keys = [...allKeys(body)];
      expect(keys.filter((key) => /patient|phone|appointment|guest|email/i.test(key))).toEqual([]);
      expect(keys.filter((key) => MONEY_KEY.test(key))).toEqual([]);
      expect(JSON.stringify(body)).not.toContain(consulta.id);
      expect(JSON.stringify(body)).not.toContain("Maria Paciente");
    });

    it("registros antigos (sem quantidade) nao aparecem no historico", async () => {
      const old = await legacyItem();
      await prisma.stockEvent.create({ data: { stockItemId: old.id, kind: "RAN_OUT", createdByStaffId: ctx.staff.owner.id } });
      expect(await movements(old.id)).toEqual([]);
    });
  });

  describe("consumo automatico ao concluir a consulta", () => {
    it("'Compareceu' desconta os usos do procedimento, um movimento por produto, e responde stockAlerts", async () => {
      const a = await item({ name: "Acido", unit: "frasco", quantity: 50, usage: [usage(ctx.clinic.short, 1)] });
      const b = await item({ name: "Seringa", unit: "seringa", quantity: 10, usage: [usage(ctx.clinic.short, 2), usage(ctx.clinic.long, 5)] });
      const outro = await item({ name: "De outro procedimento", quantity: 9, usage: [usage(ctx.clinic.long, 1)] });
      const consulta = await appointment();

      const res = await complete(consulta.id, ctx.asReception);

      expect(res.status).toBe(200);
      expect(res.body.data.appointment.status).toBe("COMPLETED");
      expect(res.body.data.stockAlerts).toEqual([]);
      expect(await quantityOf(a.id)).toBe(49);
      expect(await quantityOf(b.id)).toBe(8);
      expect(await quantityOf(outro.id)).toBe(9);
      const consumptions = await prisma.stockEvent.findMany({ where: { kind: "CONSUMPTION" }, orderBy: { stockItemId: "asc" } });
      expect(consumptions).toHaveLength(2);
      expect(consumptions.every((event) => event.appointmentId === consulta.id && event.serviceId === ctx.clinic.short.id)).toBe(true);
      const [audit] = await prisma.auditLog.findMany({ where: { action: "appointment.completed" } });
      expect(JSON.parse(audit.details)).toEqual({ from: "CONFIRMED", to: "COMPLETED", stockItems: 2, stockShortfall: false });
    });

    it("'Valor recebido' (PUT /finance/appointments/:id/income) tambem desconta, na mesma transacao, e responde stockAlerts", async () => {
      const a = await item({ quantity: 5, usage: [usage(ctx.clinic.short, 5)] });
      const consulta = await appointment();

      const res = await ctx.asOwner.put(`${FIN}/appointments/${consulta.id}/income`, { amountCents: 10000 });

      expect(res.status).toBe(200);
      expect(res.body.data.stockAlerts).toEqual([
        { itemId: a.id, name: "Resina", unit: "unidade", quantity: 0, shortfall: 0 },
      ]);
      expect(await quantityOf(a.id)).toBe(0);
      const audits = await prisma.auditLog.findMany({ where: { action: { in: ["appointment.completed", "finance.income_reported"] } } });
      for (const audit of audits) expect(JSON.parse(audit.details)).toMatchObject({ stockItems: 1, stockShortfall: false });
    });

    it("corrigir o valor de uma consulta ja concluida NAO consome de novo e nao traz stockAlerts", async () => {
      const a = await item({ quantity: 10, usage: [usage(ctx.clinic.short, 2)] });
      const consulta = await appointment();
      await ctx.asOwner.put(`${FIN}/appointments/${consulta.id}/income`, { amountCents: 10000 });

      const again = await ctx.asOwner.put(`${FIN}/appointments/${consulta.id}/income`, { amountCents: 12000 });

      expect(again.status).toBe(200);
      expect("stockAlerts" in again.body.data).toBe(false);
      expect(await quantityOf(a.id)).toBe(8);
      expect(await prisma.stockEvent.count({ where: { kind: "CONSUMPTION" } })).toBe(1);
    });

    it("estoque insuficiente nao trava: a quantidade para em 0, o movimento guarda o que faltou e vem o alerta", async () => {
      const a = await item({ name: "Acido", unit: "frasco", quantity: 1, usage: [usage(ctx.clinic.short, 3)] });
      const consulta = await appointment();

      const res = await complete(consulta.id);

      expect(res.status).toBe(200);
      expect(res.body.data.appointment.status).toBe("COMPLETED");
      expect(res.body.data.stockAlerts).toEqual([{ itemId: a.id, name: "Acido", unit: "frasco", quantity: 0, shortfall: 2 }]);
      expect(await quantityOf(a.id)).toBe(0);
      const [movement] = await prisma.stockEvent.findMany({ where: { kind: "CONSUMPTION" } });
      expect(movement).toMatchObject({ quantityDelta: -1, balanceAfter: 0, shortfall: 2 });
      const [audit] = await prisma.auditLog.findMany({ where: { action: "appointment.completed" } });
      expect(JSON.parse(audit.details).stockShortfall).toBe(true);
    });

    it("produto ja em falta tambem registra o que faltou (movimento de 0) e avisa", async () => {
      const a = await item({ quantity: 0, usage: [usage(ctx.clinic.short, 2)] });
      const res = await complete((await appointment()).id);
      expect(res.body.data.stockAlerts).toEqual([expect.objectContaining({ itemId: a.id, shortfall: 2 })]);
      const [movement] = await prisma.stockEvent.findMany({ where: { kind: "CONSUMPTION" } });
      expect(movement).toMatchObject({ quantityDelta: 0, balanceAfter: 0, shortfall: 2 });
      expect(await quantityOf(a.id)).toBe(0);
    });

    it("so produtos ativos e com quantidade conferida: o removido e o do estoque antigo sao pulados (sem movimento nem alerta)", async () => {
      const removed = await item({ name: "Removido", quantity: 5, usage: [usage(ctx.clinic.short, 1)] });
      await restock(removed.id, { quantity: 1 });
      await ctx.asOwner.delete(`${STOCK}/items/${removed.id}`); // com registro: guardado (inativo)
      const old = await legacyItem("Antigo");
      await prisma.serviceStockUsage.create({ data: { serviceId: ctx.clinic.short.id, stockItemId: old.id, perAppointment: 1 } });

      const res = await complete((await appointment()).id);

      expect(res.status).toBe(200);
      expect(res.body.data.stockAlerts).toEqual([]);
      expect(await quantityOf(removed.id)).toBe(6);
      expect(await quantityOf(old.id)).toBe(0);
      expect(await prisma.stockEvent.count({ where: { kind: "CONSUMPTION" } })).toBe(0);
      const [audit] = await prisma.auditLog.findMany({ where: { action: "appointment.completed" } });
      expect(JSON.parse(audit.details)).toEqual({ from: "CONFIRMED", to: "COMPLETED" });
    });

    it("'Faltou' (no-show) nao consome", async () => {
      const a = await item({ quantity: 5, usage: [usage(ctx.clinic.short, 1)] });
      const consulta = await appointment();
      const res = await ctx.asOwner.post(`${APPOINTMENTS}/${consulta.id}/no-show`);
      expect(res.status).toBe(200);
      expect("stockAlerts" in res.body.data).toBe(false);
      expect(await quantityOf(a.id)).toBe(5);
    });

    it("concluir duas vezes a mesma consulta consome uma so vez (a segunda da 409)", async () => {
      const a = await item({ quantity: 10, usage: [usage(ctx.clinic.short, 2)] });
      const consulta = await appointment();
      const results = await Promise.all([complete(consulta.id), complete(consulta.id, ctx.asReception)]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(await quantityOf(a.id)).toBe(8);
      expect(await prisma.stockEvent.count({ where: { kind: "CONSUMPTION" } })).toBe(1);
    });

    it("duas consultas concluidas ao mesmo tempo, mesmo produto: as duas descontam, sem negativo nem perda", async () => {
      const a = await item({ quantity: 10, usage: [usage(ctx.clinic.short, 3)] });
      const [first, second, third] = [await appointment(), await appointment(), await appointment()];

      const results = await Promise.all([complete(first.id), complete(second.id, ctx.asReception), complete(third.id)]);

      expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
      expect(await quantityOf(a.id)).toBe(1);
      expect(await prisma.stockEvent.count({ where: { kind: "CONSUMPTION" } })).toBe(3);
    });

    it("quatro consultas para 7 unidades: para em 0, nunca negativo, e a soma do que faltou fecha", async () => {
      const a = await item({ quantity: 7, usage: [usage(ctx.clinic.short, 2)] });
      const consultas = [await appointment(), await appointment(), await appointment(), await appointment()];
      await Promise.all(consultas.map((consulta) => complete(consulta.id)));

      expect(await quantityOf(a.id)).toBe(0);
      const movementsOf = await prisma.stockEvent.findMany({ where: { kind: "CONSUMPTION" } });
      expect(movementsOf).toHaveLength(4);
      const used = movementsOf.reduce((sum, event) => sum - event.quantityDelta, 0);
      const missing = movementsOf.reduce((sum, event) => sum + (event.shortfall ?? 0), 0);
      expect(used).toBe(7);
      expect(missing).toBe(1);
    });
  });

  describe("reabrir devolve exatamente o consumido", () => {
    it("devolve o que cada consumo tirou (inclusive depois de uma reposicao no meio) e apaga os movimentos", async () => {
      const a = await item({ quantity: 10, usage: [usage(ctx.clinic.short, 4)] });
      const consulta = await appointment();
      await complete(consulta.id);
      expect(await quantityOf(a.id)).toBe(6);
      await restock(a.id, { quantity: 20 });

      const res = await ctx.asOwner.post(`${APPOINTMENTS}/${consulta.id}/reopen`);

      expect(res.status).toBe(200);
      expect(res.body.data.appointment.status).toBe("CONFIRMED");
      expect(await quantityOf(a.id)).toBe(30);
      expect(await prisma.stockEvent.count({ where: { kind: "CONSUMPTION" } })).toBe(0);
      const [audit] = await prisma.auditLog.findMany({ where: { action: "appointment.reopened" } });
      expect(JSON.parse(audit.details)).toMatchObject({ stockReturned: 1 });
    });

    it("devolve so o que foi descontado, nao o planejado, quando faltou estoque", async () => {
      const a = await item({ quantity: 1, usage: [usage(ctx.clinic.short, 3)] });
      const consulta = await appointment();
      await complete(consulta.id);
      await ctx.asOwner.post(`${APPOINTMENTS}/${consulta.id}/reopen`);
      expect(await quantityOf(a.id)).toBe(1);
    });

    it("concluir de novo consome outra vez; reabrir de falta nao devolve nada", async () => {
      const a = await item({ quantity: 10, usage: [usage(ctx.clinic.short, 2)] });
      const consulta = await appointment();
      await complete(consulta.id);
      await ctx.asOwner.post(`${APPOINTMENTS}/${consulta.id}/reopen`);
      await complete(consulta.id);
      expect(await quantityOf(a.id)).toBe(8);

      const faltou = await appointment();
      await ctx.asOwner.post(`${APPOINTMENTS}/${faltou.id}/no-show`);
      await ctx.asOwner.post(`${APPOINTMENTS}/${faltou.id}/reopen`);
      expect(await quantityOf(a.id)).toBe(8);
    });

    it("a devolucao nunca passa de 99.999: corta no teto e a auditoria registra stockClipped", async () => {
      const a = await item({ quantity: 10, usage: [usage(ctx.clinic.short, 4)] });
      const consulta = await appointment();
      await complete(consulta.id);
      await restock(a.id, { quantity: 99990 }); // 6 + 99.990 = 99.996

      await ctx.asOwner.post(`${APPOINTMENTS}/${consulta.id}/reopen`);

      expect(await quantityOf(a.id)).toBe(99999);
      const [audit] = await prisma.auditLog.findMany({ where: { action: "appointment.reopened" } });
      expect(JSON.parse(audit.details)).toMatchObject({ stockReturned: 1, stockClipped: true });
    });

    it("sem corte, a auditoria nao traz stockClipped", async () => {
      await item({ quantity: 10, usage: [usage(ctx.clinic.short, 4)] });
      const consulta = await appointment();
      await complete(consulta.id);
      await ctx.asOwner.post(`${APPOINTMENTS}/${consulta.id}/reopen`);
      const [audit] = await prisma.auditLog.findMany({ where: { action: "appointment.reopened" } });
      expect("stockClipped" in JSON.parse(audit.details)).toBe(false);
    });

    it("produto removido depois recebe a devolucao assim mesmo", async () => {
      const a = await item({ quantity: 10, usage: [usage(ctx.clinic.short, 2)] });
      const consulta = await appointment();
      await complete(consulta.id);
      await ctx.asOwner.delete(`${STOCK}/items/${a.id}`);
      expect((await row(a.id)).active).toBe(false);

      await ctx.asOwner.post(`${APPOINTMENTS}/${consulta.id}/reopen`);

      expect(await quantityOf(a.id)).toBe(10);
    });

    it("consulta concluida com valor: reabrir devolve o estoque e apaga o ganho", async () => {
      const a = await item({ quantity: 10, usage: [usage(ctx.clinic.short, 2)] });
      const consulta = await appointment();
      await ctx.asOwner.put(`${FIN}/appointments/${consulta.id}/income`, { amountCents: 5000 });
      await ctx.asOwner.post(`${APPOINTMENTS}/${consulta.id}/reopen`);
      expect(await quantityOf(a.id)).toBe(10);
      expect(await prisma.financeEntry.count({ where: { appointmentId: consulta.id } })).toBe(0);
    });
  });

  describe("dinheiro: o valor unitario so aparece para quem tem finance.view", () => {
    it("canario 987653: nenhuma resposta da recepcao traz o numero nem a chave unitPriceCents; a da proprietaria traz", async () => {
      const created = await item({ name: "Canario", quantity: 5, unitPriceCents: PRICE_CANARY, usage: [usage(ctx.clinic.short, 5)] });
      const consulta = await appointment();
      const second = await appointment();
      const responses = [
        ["GET /items", await ctx.asReception.get(`${STOCK}/items?includeInactive=true`)],
        ["POST /items", await create({ name: "Outro da recepcao" }, ctx.asReception)],
        ["PATCH /items/:id", await ctx.asReception.patch(`${STOCK}/items/${created.id}`, { name: "Canario renomeado" })],
        ["POST restocks", await restock(created.id, { quantity: 1 }, ctx.asReception)],
        ["POST corrections", await correct(created.id, { quantity: 3, expectedQuantity: 6, reason: "COUNT" }, ctx.asReception)],
        ["GET movements", await ctx.asReception.get(`${STOCK}/items/${created.id}/movements`)],
        ["DELETE /items/:id (guarda)", await ctx.asReception.delete(`${STOCK}/items/${(await item({ name: "Para guardar" })).id}`)],
        ["POST complete", await complete(consulta.id, ctx.asReception)],
        ["POST complete (alerta)", await complete(second.id, ctx.asReception)],
        ["GET /indicators", await ctx.asReception.get("/api/admin/indicators?month=2030-03")],
        ["PATCH valor (403)", await ctx.asReception.patch(`${STOCK}/items/${created.id}`, { unitPriceCents: 1 })],
        ["POST valor (403)", await create({ name: "Com valor", unitPriceCents: 1 }, ctx.asReception)],
      ];
      for (const [name, res] of responses) {
        expect(res.status, name).toBeLessThan(500);
        expect([...allKeys(res.body)].filter((key) => key === "unitPriceCents" || MONEY_KEY.test(key)), name).toEqual([]);
        expect(JSON.stringify(res.body), name).not.toContain(String(PRICE_CANARY));
      }
      expect(responses.find(([name]) => name === "POST complete (alerta)")[1].body.data.stockAlerts.length).toBeGreaterThan(0);

      const owner = await ctx.asOwner.get(`${STOCK}/items`);
      expect(owner.body.data.items.find((entry) => entry.id === created.id).unitPriceCents).toBe(PRICE_CANARY);
    });

    it("o estoque nao cria gasto no financeiro (D37): repor com valor nao lanca nada", async () => {
      const created = await item({ unitPriceCents: 100 });
      await restock(created.id, { quantity: 5, unitPriceCents: 200 });
      expect(await prisma.financeEntry.count()).toBe(0);
    });

    it("auditoria nunca guarda valor, nome do produto, paciente nem consulta", async () => {
      const created = await item({ name: "Segredo da clinica", unitPriceCents: PRICE_CANARY, usage: [usage(ctx.clinic.short, 1)] });
      await restock(created.id, { quantity: 1, unitPriceCents: PRICE_CANARY + 1 });
      await correct(created.id, { quantity: 3, expectedQuantity: 11, reason: "OTHER" });
      await complete((await appointment()).id);
      const text = JSON.stringify(await prisma.auditLog.findMany());
      expect(text).not.toMatch(/987653|987654|segredo/i);
    });
  });

  describe("origem e limite", () => {
    it("Origin estrito nas rotas de escrita novas (403 FORBIDDEN_ORIGIN) e nada muda", async () => {
      const created = await item();
      const attacks = [{ Origin: "https://evil.example" }, {}, { Origin: ADMIN_ORIGIN, "Sec-Fetch-Site": "cross-site" }];
      for (const headers of attacks) {
        for (const [path, body] of [
          [`${STOCK}/items/${created.id}/restocks`, { quantity: 1 }],
          [`${STOCK}/items/${created.id}/corrections`, { quantity: 1, expectedQuantity: 10, reason: "COUNT" }],
        ]) {
          const res = await request(ctx.app).post(path).set({ Cookie: ctx.cookies.owner, ...headers }).send(body);
          expect(res.status).toBe(403);
          expect(res.body.error.code).toBe("FORBIDDEN_ORIGIN");
        }
      }
      expect(await quantityOf(created.id)).toBe(10);
    });

    it("limite de escrita: com a cota esgotada, repor e corrigir respondem 429", async () => {
      const limited = await setupAgenda({ limits: { adminWrite: { limit: 1 } } });
      const first = await limited.asOwner.post(`${STOCK}/items`, { name: "Primeiro", quantity: 3 });
      expect(first.status).toBe(201);
      const id = first.body.data.item.id;
      expect((await limited.asOwner.post(`${STOCK}/items/${id}/restocks`, { quantity: 1 })).status).toBe(429);
      expect((await limited.asOwner.post(`${STOCK}/items/${id}/corrections`, { quantity: 1, expectedQuantity: 3, reason: "COUNT" })).status).toBe(429);
    });
  });
});
