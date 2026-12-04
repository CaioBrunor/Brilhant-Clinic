import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { MONEY_KEY, allKeys, setupAgenda } from "../../../test/agenda.js";

const STOCK = "/api/admin/stock";
const MINUTE = 60 * 1000;

describe("estoque minimo (/api/admin/stock)", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAgenda();
  });

  const create = (name = "Resina", who = ctx.asOwner) => who.post(`${STOCK}/items`, { name });
  const event = (id, kind, who = ctx.asOwner) => who.post(`${STOCK}/items/${id}/events`, { kind });
  const list = async (query = "", who = ctx.asOwner) => (await who.get(`${STOCK}/items${query}`)).body.data.items;

  describe("acesso", () => {
    it("proprietaria e recepcao usam tudo; anonimo recebe 401 em todas as rotas", async () => {
      for (const who of [ctx.asOwner, ctx.asReception]) {
        const created = await create(`Item ${Math.random()}`, who);
        expect(created.status).toBe(201);
        const id = created.body.data.item.id;
        expect((await who.get(`${STOCK}/items`)).status).toBe(200);
        expect((await who.patch(`${STOCK}/items/${id}`, { name: `Renomeado ${Math.random()}` })).status).toBe(200);
        const recorded = await event(id, "RESTOCKED", who);
        expect(recorded.status).toBe(201);
        expect((await who.delete(`${STOCK}/events/${recorded.body.data.item.lastEvent.id}`)).status).toBe(200);
      }

      const item = (await list())[0];
      for (const res of [
        await ctx.anonymous.get(`${STOCK}/items`),
        await ctx.anonymous.post(`${STOCK}/items`, { name: "X" }),
        await ctx.anonymous.patch(`${STOCK}/items/${item.id}`, { name: "X" }),
        await ctx.anonymous.post(`${STOCK}/items/${item.id}/events`, { kind: "RESTOCKED" }),
        await ctx.anonymous.delete(`${STOCK}/events/${item.id}`),
      ]) {
        expect(res.status).toBe(401);
      }
    });

    it("nenhuma resposta traz campo de valor", async () => {
      const item = (await create()).body.data.item;
      const recorded = await event(item.id, "RAN_OUT");
      for (const body of [(await ctx.asReception.get(`${STOCK}/items`)).body, recorded.body]) {
        expect([...allKeys(body)].filter((key) => MONEY_KEY.test(key))).toEqual([]);
      }
    });
  });

  describe("itens", () => {
    it("cria o item (sem registro ainda) e lista por nome; o formato e o do contrato", async () => {
      const res = await create("  Resina composta  ");
      expect(res.status).toBe(201);
      expect(res.body.data.item).toEqual({
        id: expect.any(String),
        name: "Resina composta",
        active: true,
        status: "NO_RECORD",
        lastEvent: null,
      });

      await create("Anestesico");
      await create("Luvas");
      expect((await list()).map((i) => i.name)).toEqual(["Anestesico", "Luvas", "Resina composta"]);
    });

    it("nome repetido (sem diferenciar maiusculas nem acentos): 409 STOCK_ITEM_EXISTS", async () => {
      await create("Resina");
      for (const name of ["Resina", "RESINA", "resina ", "Résina"]) {
        const res = await create(name);
        expect(res.status, name).toBe(409);
        expect(res.body.error.code).toBe("STOCK_ITEM_EXISTS");
      }
      expect(await prisma.stockItem.count()).toBe(1);
    });

    it("422: nome vazio, longo, com caractere de controle, campo a mais (valor, quantidade, fornecedor)", async () => {
      for (const body of [{}, { name: "   " }, { name: "a".repeat(81) }, { name: "Linha\nDois" }, { name: "Resina", priceCents: 100 }, { name: "Resina", quantity: 3 }, { name: "Resina", supplier: "X" }, { name: 5 }]) {
        expect((await ctx.asOwner.post(`${STOCK}/items`, body)).status, JSON.stringify(body)).toBe(422);
      }
      expect((await create("a".repeat(80))).status).toBe(201);
      expect(await prisma.stockItem.count()).toBe(1);
    });

    it("renomear e desativar; nome repetido na troca da 409; 422 sem campo; 404 se nao existe", async () => {
      const resin = (await create("Resina")).body.data.item;
      const gloves = (await create("Luvas")).body.data.item;

      expect((await ctx.asOwner.patch(`${STOCK}/items/${resin.id}`, { name: "Resina nova" })).body.data.item.name).toBe("Resina nova");
      const clash = await ctx.asOwner.patch(`${STOCK}/items/${gloves.id}`, { name: "RESINA NOVA" });
      expect(clash.status).toBe(409);
      expect(clash.body.error.code).toBe("STOCK_ITEM_EXISTS");
      expect((await ctx.asOwner.patch(`${STOCK}/items/${resin.id}`, {})).status).toBe(422);
      expect((await ctx.asOwner.patch(`${STOCK}/items/${resin.id}`, { priceCents: 1 })).status).toBe(422);
      expect((await ctx.asOwner.patch(`${STOCK}/items/00000000-0000-4000-8000-000000000000`, { active: false })).status).toBe(404);

      const off = await ctx.asOwner.patch(`${STOCK}/items/${resin.id}`, { active: false });
      expect(off.body.data.item.active).toBe(false);
    });

    it("o item desativado some da lista; includeInactive=true devolve tudo", async () => {
      const resin = (await create("Resina")).body.data.item;
      await create("Luvas");
      await ctx.asOwner.patch(`${STOCK}/items/${resin.id}`, { active: false });

      expect((await list()).map((i) => i.name)).toEqual(["Luvas"]);
      expect((await list("?includeInactive=true")).map((i) => i.name)).toEqual(["Luvas", "Resina"]);
      expect((await list("?includeInactive=false")).map((i) => i.name)).toEqual(["Luvas"]);
      expect((await ctx.asOwner.get(`${STOCK}/items?includeInactive=talvez`)).status).toBe(422);
      expect((await ctx.asOwner.get(`${STOCK}/items?x=1`)).status).toBe(422);
    });
  });

  describe("Acabou e Reposto", () => {
    it("a situacao vem do ultimo registro, com a hora do SERVIDOR", async () => {
      const item = (await create()).body.data.item;

      const out = await event(item.id, "RAN_OUT");
      expect(out.status).toBe(201);
      expect(out.body.data.item).toMatchObject({
        status: "OUT",
        lastEvent: { id: expect.any(String), kind: "RAN_OUT", occurredAt: ctx.clock().toISOString() },
      });

      ctx.clock.advance(5 * MINUTE);
      const back = await event(item.id, "RESTOCKED");
      expect(back.body.data.item).toMatchObject({ status: "IN_STOCK", lastEvent: { kind: "RESTOCKED", occurredAt: ctx.clock().toISOString() } });
    });

    it("a hora nao vem do cliente: campo extra (occurredAt) da 422", async () => {
      const item = (await create()).body.data.item;
      const res = await ctx.asOwner.post(`${STOCK}/items/${item.id}/events`, { kind: "RAN_OUT", occurredAt: "2020-01-01T00:00:00Z" });
      expect(res.status).toBe(422);
      expect(await prisma.stockEvent.count()).toBe(0);
    });

    it("'Acabou' com o item ja em falta: 409 STOCK_ALREADY_OUT", async () => {
      const item = (await create()).body.data.item;
      await event(item.id, "RAN_OUT");
      ctx.clock.advance(MINUTE);

      const again = await event(item.id, "RAN_OUT");

      expect(again.status).toBe(409);
      expect(again.body.error.code).toBe("STOCK_ALREADY_OUT");
      expect(await prisma.stockEvent.count()).toBe(1);
    });

    it("'Reposto' vale a qualquer momento, inclusive repor antes de acabar e repor de novo", async () => {
      const item = (await create()).body.data.item;
      expect((await event(item.id, "RESTOCKED")).status).toBe(201);
      ctx.clock.advance(MINUTE);
      expect((await event(item.id, "RESTOCKED")).status).toBe(201);
      expect(await prisma.stockEvent.count()).toBe(2);
    });

    it("item desativado nao recebe registro novo: 409 STOCK_ITEM_INACTIVE", async () => {
      const item = (await create()).body.data.item;
      await ctx.asOwner.patch(`${STOCK}/items/${item.id}`, { active: false });
      for (const kind of ["RAN_OUT", "RESTOCKED"]) {
        const res = await event(item.id, kind);
        expect(res.status).toBe(409);
        expect(res.body.error.code).toBe("STOCK_ITEM_INACTIVE");
      }
    });

    it("404 se o item nao existe; 422 para tipo desconhecido ou id malformado", async () => {
      expect((await event("00000000-0000-4000-8000-000000000000", "RAN_OUT")).status).toBe(404);
      expect((await event("nao-e-uuid", "RAN_OUT")).status).toBe(422);
      const item = (await create()).body.data.item;
      expect((await event(item.id, "SUMIU")).status).toBe(422);
    });

    it("dois 'Acabou' ao mesmo tempo: um vence", async () => {
      const item = (await create()).body.data.item;
      const results = await Promise.all([event(item.id, "RAN_OUT"), event(item.id, "RAN_OUT", ctx.asReception)]);
      expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
      expect(await prisma.stockEvent.count()).toBe(1);
    });
  });

  describe("Desfazer", () => {
    it("apaga o ultimo registro e a situacao volta ao registro anterior", async () => {
      const item = (await create()).body.data.item;
      await event(item.id, "RESTOCKED");
      ctx.clock.advance(MINUTE);
      const out = await event(item.id, "RAN_OUT");

      const undone = await ctx.asReception.delete(`${STOCK}/events/${out.body.data.item.lastEvent.id}`);

      expect(undone.status).toBe(200);
      expect(undone.body.data.item).toMatchObject({ status: "IN_STOCK", lastEvent: { kind: "RESTOCKED" } });
      expect(await prisma.stockEvent.count()).toBe(1);
    });

    it("desfazer o unico registro deixa o item sem registro", async () => {
      const item = (await create()).body.data.item;
      const first = await event(item.id, "RAN_OUT");
      const undone = await ctx.asOwner.delete(`${STOCK}/events/${first.body.data.item.lastEvent.id}`);
      expect(undone.body.data.item).toMatchObject({ status: "NO_RECORD", lastEvent: null });
    });

    it("registro que nao e o ultimo: 409 NOT_LAST_EVENT, e nada e apagado", async () => {
      const item = (await create()).body.data.item;
      const first = await event(item.id, "RAN_OUT");
      ctx.clock.advance(MINUTE);
      await event(item.id, "RESTOCKED");

      const res = await ctx.asOwner.delete(`${STOCK}/events/${first.body.data.item.lastEvent.id}`);

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("NOT_LAST_EVENT");
      expect(await prisma.stockEvent.count()).toBe(2);
    });

    it("o ultimo e por item: desfazer o de um item nao depende dos de outro", async () => {
      const a = (await create("A")).body.data.item;
      const b = (await create("B")).body.data.item;
      const first = await event(a.id, "RAN_OUT");
      ctx.clock.advance(MINUTE);
      await event(b.id, "RAN_OUT");
      expect((await ctx.asOwner.delete(`${STOCK}/events/${first.body.data.item.lastEvent.id}`)).status).toBe(200);
    });

    it("404 se nao existe (inclusive desfazer duas vezes); 422 se o id e malformado", async () => {
      const item = (await create()).body.data.item;
      const rec = await event(item.id, "RAN_OUT");
      const id = rec.body.data.item.lastEvent.id;
      expect((await ctx.asOwner.delete(`${STOCK}/events/${id}`)).status).toBe(200);
      expect((await ctx.asOwner.delete(`${STOCK}/events/${id}`)).status).toBe(404);
      expect((await ctx.asOwner.delete(`${STOCK}/events/nao-e-uuid`)).status).toBe(422);
    });
  });

  describe("auditoria", () => {
    it("registra criar, editar, registrar e desfazer, sem o nome do item", async () => {
      const item = (await create("Segredo da clinica")).body.data.item;
      await ctx.asReception.patch(`${STOCK}/items/${item.id}`, { active: true, name: "Outro nome secreto" });
      const rec = await event(item.id, "RAN_OUT", ctx.asReception);
      await ctx.asReception.delete(`${STOCK}/events/${rec.body.data.item.lastEvent.id}`);

      const rows = await prisma.auditLog.findMany({ where: { action: { startsWith: "stock." } }, orderBy: { action: "asc" } });
      expect(rows.map((r) => r.action)).toEqual(["stock.event_recorded", "stock.event_undone", "stock.item_created", "stock.item_updated"]);
      for (const row of rows) {
        expect(row).toMatchObject({ entityType: "stock_item", entityId: item.id });
        expect(row.details ?? "").not.toMatch(/secret|Segredo/i);
      }
      const updated = rows.find((r) => r.action === "stock.item_updated");
      expect(JSON.parse(updated.details)).toEqual({ fields: ["name", "active"] });
      expect(rows.find((r) => r.action === "stock.event_recorded").actorStaffId).toBe(ctx.staff.reception.id);
    });
  });
});
