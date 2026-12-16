import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { MONEY_KEY, allKeys, setupAgenda, stillPending } from "../../../test/agenda.js";
import { ADMIN_ORIGIN } from "../../../test/staff.js";

const STOCK = "/api/admin/stock";
const GHOST = "00000000-0000-4000-8000-000000000000";

// Segura a trava EXCLUSIVA (FOR UPDATE) do produto numa transacao aberta de fora, como o servico faz;
// com `staffId`, cria nela um registro "Reposto" que so vira visivel no `release()` (commit).
async function holdItemLock(itemId, { staffId } = {}) {
  let release;
  let ready;
  const released = new Promise((resolve) => {
    release = resolve;
  });
  const locked = new Promise((resolve) => {
    ready = resolve;
  });
  const transaction = prisma.$transaction(
    async (db) => {
      await db.$queryRaw`SELECT id FROM stock_items WHERE id = ${itemId} FOR UPDATE`;
      if (staffId) {
        await db.stockEvent.create({ data: { stockItemId: itemId, kind: "RESTOCKED", occurredAt: new Date(), createdByStaffId: staffId } });
      }
      ready();
      await released;
    },
    { timeout: 20000 },
  );
  await locked;
  return {
    release: async () => {
      release();
      await transaction;
    },
  };
}

// Remover produto do estoque: DELETE /items/:id. Sem registro apaga de verdade; com registro
// guarda (active=false) para o giro do mes nao perder historico.
describe("remover produto do estoque (DELETE /api/admin/stock/items/:id)", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAgenda();
  });

  const create = async (name = "Luvas", who = ctx.asOwner) =>
    (await who.post(`${STOCK}/items`, { name, quantity: 5 })).body.data.item;
  // "Registro" = qualquer movimento alem da quantidade inicial: RESTOCKED pela rota de reposicao;
  // RAN_OUT (registro antigo, sem quantidade) direto no banco, como veio do estoque antigo.
  const record = async (id, kind = "RAN_OUT", who = ctx.asOwner) => {
    if (kind === "RESTOCKED") return who.post(`${STOCK}/items/${id}/restocks`, { quantity: 3 });
    await prisma.stockEvent.create({ data: { stockItemId: id, kind, createdByStaffId: ctx.staff.owner.id } });
    return null;
  };
  const remove = (id, who = ctx.asOwner) => who.delete(`${STOCK}/items/${id}`);
  const removalAudits = () => prisma.auditLog.findMany({ where: { action: "stock.item_removed" } });

  describe("produto sem nenhum registro", () => {
    it("apaga de verdade, responde DELETED com o id e libera o nome", async () => {
      const item = await create("Luvas");

      const res = await remove(item.id);

      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({ outcome: "DELETED", id: item.id });
      expect(await prisma.stockItem.count()).toBe(0);
      expect((await ctx.asOwner.post(`${STOCK}/items`, { name: "Luvas", quantity: 1 })).status).toBe(201);
      expect(await prisma.stockEvent.count({ where: { stockItemId: item.id } })).toBe(0); // a quantidade inicial sai junto
    });

    it("apaga tambem o produto desativado que nunca teve registro", async () => {
      const item = await create("Mascaras");
      await ctx.asOwner.patch(`${STOCK}/items/${item.id}`, { active: false });

      const res = await remove(item.id);

      expect(res.body.data).toEqual({ outcome: "DELETED", id: item.id });
      expect(await prisma.stockItem.count()).toBe(0);
    });

    it("audita stock.item_removed com so o resultado, sem o nome do produto, e o id fica no registro", async () => {
      const item = await create("Segredo da clinica");

      await remove(item.id, ctx.asReception);

      const rows = await removalAudits();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ entityType: "stock_item", entityId: item.id, actorStaffId: ctx.staff.reception.id });
      expect(JSON.parse(rows[0].details)).toEqual({ outcome: "DELETED" });
      expect(JSON.stringify(rows[0])).not.toMatch(/segredo/i);
    });

    it("dois pedidos ao mesmo tempo: um apaga, o outro recebe 404", async () => {
      const item = await create();

      const results = await Promise.all([remove(item.id), remove(item.id, ctx.asReception)]);

      expect(results.map((r) => r.status).sort()).toEqual([200, 404]);
      expect(await removalAudits()).toHaveLength(1);
    });
  });

  describe("produto com registro", () => {
    it("guarda (active=false) e devolve o produto no formato da lista, com hasMovements", async () => {
      const item = await create("Resina");
      await record(item.id, "RESTOCKED");

      const res = await remove(item.id);

      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({
        outcome: "ARCHIVED",
        item: {
          id: item.id,
          name: "Resina",
          unit: "unidade",
          quantity: 8,
          quantityKnown: true,
          active: false,
          hasMovements: true,
          status: "IN_STOCK",
          usage: [],
          unitPriceCents: null,
        },
      });
      expect(await prisma.stockItem.count()).toBe(1);
      expect(await prisma.stockEvent.count()).toBe(2); // quantidade inicial + reposicao
    });

    it("so a quantidade inicial nao conta como registro: hasMovements falso e o produto e apagado com ela", async () => {
      const item = await create("Resina");
      expect(item.hasMovements).toBe(false);
      expect(await prisma.stockEvent.count({ where: { stockItemId: item.id } })).toBe(1);
      expect((await remove(item.id)).body.data.outcome).toBe("DELETED");
    });

    it("registro antigo (RAN_OUT, sem quantidade) conta como registro: guarda o produto", async () => {
      const item = await create("Antigo");
      await record(item.id, "RAN_OUT");
      expect((await remove(item.id)).body.data.outcome).toBe("ARCHIVED");
    });

    it("some da lista padrao, aparece com includeInactive=true e volta com o PATCH active=true", async () => {
      const item = await create("Resina");
      await record(item.id, "RESTOCKED");
      await remove(item.id);

      const names = async (query) => (await ctx.asOwner.get(`${STOCK}/items${query}`)).body.data.items.map((i) => i.name);
      expect(await names("")).toEqual([]);
      expect(await names("?includeInactive=true")).toEqual(["Resina"]);

      const restored = await ctx.asOwner.patch(`${STOCK}/items/${item.id}`, { active: true });
      expect(restored.body.data.item).toMatchObject({ active: true, status: "IN_STOCK", quantity: 8 });
      expect(await names("")).toEqual(["Resina"]);
    });

    it("o nome do produto guardado continua reservado: 409 STOCK_ITEM_EXISTS", async () => {
      const item = await create("Resina");
      await record(item.id);
      await remove(item.id);

      const res = await ctx.asOwner.post(`${STOCK}/items`, { name: "RESINA", quantity: 1 });

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("STOCK_ITEM_EXISTS");
    });

    it("o produto guardado nao recebe registro novo (409 STOCK_ITEM_INACTIVE)", async () => {
      const item = await create();
      await record(item.id);
      await remove(item.id);

      const res = await record(item.id, "RESTOCKED");

      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("STOCK_ITEM_INACTIVE");
    });

    it("audita ARCHIVED uma vez; repetir e idempotente: mesma resposta, nada muda e nao audita de novo", async () => {
      const item = await create("Resina");
      await record(item.id);

      const first = await remove(item.id);
      const again = await remove(item.id, ctx.asReception);

      expect(again.status).toBe(200);
      // A recepcao recebe o mesmo produto, so sem a chave do valor unitario (dinheiro).
      const { unitPriceCents: _price, ...firstItem } = first.body.data.item;
      expect(again.body.data).toEqual({ outcome: "ARCHIVED", item: firstItem });
      expect(await prisma.stockItem.count()).toBe(1);
      expect(await prisma.stockEvent.count()).toBe(2); // inicial + o registro antigo
      const rows = await removalAudits();
      expect(rows).toHaveLength(1);
      expect(JSON.parse(rows[0].details)).toEqual({ outcome: "ARCHIVED" });
      expect(rows[0]).toMatchObject({ entityId: item.id, actorStaffId: ctx.staff.owner.id });
    });

    it("o produto guardado continua no giro do mes (indicadores)", async () => {
      const item = await create("Resina");
      await record(item.id, "RESTOCKED");
      await remove(item.id);

      const res = await ctx.asReception.get("/api/admin/indicators?month=2030-03");

      expect(res.status).toBe(200);
      expect(res.body.data.current.stockTurnover).toEqual({
        restocks: 1,
        byItem: [{ itemId: item.id, name: "Resina", restocks: 1 }],
      });
    });

    it("remocao que chega com um registro ainda nao confirmado espera a trava e guarda o produto (nao apaga)", async () => {
      const item = await create("Resina");
      const lock = await holdItemLock(item.id, { staffId: ctx.staff.owner.id });

      const removal = remove(item.id);
      expect(await stillPending(removal)).toBe(true);
      await lock.release();
      const res = await removal;

      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ outcome: "ARCHIVED", item: { id: item.id, active: false, status: "IN_STOCK" } });
      expect(await prisma.stockItem.count()).toBe(1);
      expect(await prisma.stockEvent.count()).toBe(2); // inicial + o registro que esperou na trava
    });

    it("remocao que entra primeiro na fila da trava apaga; o registro que vem depois recebe 404", async () => {
      const item = await create("Resina");
      const lock = await holdItemLock(item.id);

      const removal = remove(item.id);
      expect(await stillPending(removal)).toBe(true);
      const recording = record(item.id, "RESTOCKED");
      expect(await stillPending(recording)).toBe(true);
      await lock.release();
      const [removed, recorded] = [await removal, await recording];

      expect(removed.body.data).toEqual({ outcome: "DELETED", id: item.id });
      expect(recorded.status).toBe(404);
      expect(await prisma.stockItem.count()).toBe(0);
      expect(await prisma.stockEvent.count()).toBe(0);
    });
  });

  describe("erros e acesso", () => {
    it("404 NOT_FOUND se o produto nao existe, inclusive depois de apagado", async () => {
      const item = await create();
      await remove(item.id);

      for (const id of [GHOST, item.id]) {
        const res = await remove(id);
        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe("NOT_FOUND");
        expect(res.body.error.message).toBe("Produto não encontrado.");
      }
      expect(await removalAudits()).toHaveLength(1);
    });

    it("422 se o id nao e um UUID, e nada muda", async () => {
      await create();

      const res = await ctx.asOwner.delete(`${STOCK}/items/nao-e-uuid`);

      expect(res.status).toBe(422);
      expect(await prisma.stockItem.count()).toBe(1);
      expect(await removalAudits()).toHaveLength(0);
    });

    it("a recepcao tambem pode remover (stock.manage)", async () => {
      const item = await create();
      expect((await remove(item.id, ctx.asReception)).status).toBe(200);
    });

    it("sem sessao: 401 UNAUTHENTICATED, e nada muda", async () => {
      const item = await create();

      const res = await remove(item.id, ctx.anonymous);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("UNAUTHENTICATED");
      expect(await prisma.stockItem.count()).toBe(1);
    });

    // As duas contas da equipe tem stock.manage, entao nao ha conta real sem a permissao para um 403
    // aqui; a rota `stock.manage` esta na matriz rota x perfil (staff.routes.matrix.test.js).

    describe("Origin estrito (com cookie valido da proprietaria)", () => {
      const attacks = {
        "Origin do site": { Origin: "http://localhost:5173" },
        "Origin de outro site": { Origin: "https://evil.example" },
        "sem Origin": {},
        "Origin: null": { Origin: "null" },
        "Origin certo com Sec-Fetch-Site cross-site": { Origin: ADMIN_ORIGIN, "Sec-Fetch-Site": "cross-site" },
      };

      for (const [label, headers] of Object.entries(attacks)) {
        it(`403 FORBIDDEN_ORIGIN e o produto fica: ${label}`, async () => {
          const item = await create();

          const res = await request(ctx.app)
            .delete(`${STOCK}/items/${item.id}`)
            .set({ Cookie: ctx.cookies.owner, ...headers });

          expect(res.status).toBe(403);
          expect(res.body.error.code).toBe("FORBIDDEN_ORIGIN");
          expect(await prisma.stockItem.count()).toBe(1);
          expect(await removalAudits()).toHaveLength(0);
        });
      }
    });

    it("limite de escrita: com a cota esgotada, a remocao responde 429", async () => {
      const limited = await setupAgenda({ limits: { adminWrite: { limit: 1 } } });
      const first = await limited.asOwner.post(`${STOCK}/items`, { name: "Primeiro", quantity: 1 });
      expect(first.status).toBe(201);

      const res = await limited.asOwner.delete(`${STOCK}/items/${first.body.data.item.id}`);

      expect(res.status).toBe(429);
      expect(res.body.error.code).toBe("TOO_MANY_REQUESTS");
      expect(await prisma.stockItem.count()).toBe(1);
    });

    it("a resposta da remocao para a recepcao (nem a de erro) nunca traz chave de valor", async () => {
      const plain = await create("Sem registro");
      const used = await create("Com registro");
      await record(used.id);

      const responses = [
        await remove(plain.id, ctx.asReception),
        await remove(used.id, ctx.asReception),
        await remove(used.id, ctx.asReception),
        await remove(GHOST, ctx.asReception),
      ];

      expect(responses.map((r) => r.status)).toEqual([200, 200, 200, 404]);
      for (const res of responses) {
        expect([...allKeys(res.body)].filter((key) => MONEY_KEY.test(key))).toEqual([]);
      }
    });
  });
});
