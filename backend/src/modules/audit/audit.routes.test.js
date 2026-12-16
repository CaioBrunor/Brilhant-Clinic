import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { AUDIT_ACTIONS } from "./audit.actions.js";
import { DAYS, at, setupAgenda } from "../../../test/agenda.js";

const AUDIT = "/api/admin/audit";

describe("leitura da auditoria (GET /api/admin/audit)", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAgenda();
    // Os logins do preparo gravam auditoria: cada cenario parte so do que ele mesmo cria.
    await prisma.auditLog.deleteMany();
  });

  const query = (params) => `${AUDIT}?${new URLSearchParams(params)}`;
  const insert = (rows) =>
    prisma.auditLog.createMany({
      data: rows.map((row) => ({ entityType: "staff_user", action: "staff.password_changed", ...row })),
    });
  const range = { from: "2030-03-01", to: "2030-03-31" };
  const get = (params = range, who = ctx.asOwner) => who.get(query(params));

  describe("acesso", () => {
    it("401 sem sessao; 403 para a recepcao (sem dado, antes de validar); 200 para a proprietaria", async () => {
      expect((await ctx.anonymous.get(query(range))).status).toBe(401);
      for (const params of [range, { from: "lixo" }, {}]) {
        const res = await ctx.asReception.get(query(params));
        expect(res.status).toBe(403);
        expect(res.body).toEqual({ error: { code: "FORBIDDEN", message: "Sem permissão para esta ação." } });
      }
      expect((await get()).status).toBe(200);
    });

    it("a auditoria e imutavel: nao existe rota de criar, editar nem apagar (404)", async () => {
      await insert([{ createdAt: at(DAYS.monday, "10:00") }]);
      const row = await prisma.auditLog.findFirstOrThrow({ where: { action: "staff.password_changed" } });
      for (const [method, path] of [
        ["post", AUDIT],
        ["put", `${AUDIT}/${row.id}`],
        ["patch", `${AUDIT}/${row.id}`],
        ["delete", `${AUDIT}/${row.id}`],
        ["delete", AUDIT],
      ]) {
        const res = await ctx.asOwner[method](path, {});
        expect(res.status, `${method} ${path}`).toBe(404);
      }
      expect(await prisma.auditLog.count({ where: { id: row.id } })).toBe(1);
    });
  });

  describe("conteudo", () => {
    it("formato do evento: acao, autor (com o PERFIL), entidade, detalhes ja como objeto e data", async () => {
      await insert([
        {
          action: "staff.sessions_revoked",
          actorStaffId: ctx.staff.reception.id,
          entityId: ctx.staff.reception.id,
          details: '{"count":2}',
          createdAt: at(DAYS.monday, "10:00"),
        },
      ]);

      const res = await get({ from: DAYS.monday, to: DAYS.monday });

      expect(res.body.data.timeZone).toBe("America/Fortaleza");
      expect(res.body.data.events).toEqual([
        {
          id: expect.any(String),
          action: "staff.sessions_revoked",
          actor: { id: ctx.staff.reception.id, name: "Carla Recepcao", role: "RECEPTION" },
          entityType: "staff_user",
          entityId: ctx.staff.reception.id,
          details: { count: 2 },
          createdAt: at(DAYS.monday, "10:00").toISOString(),
        },
      ]);
      expect(res.body.data.nextCursor).toBeNull();
    });

    it("acao do sistema, do script ou de tentativa sem autor: actor nulo; sem detalhes: details nulo", async () => {
      await insert([{ action: "staff.owner_created", details: '{"via":"SCRIPT"}', createdAt: at(DAYS.monday, "09:00") }, { action: "staff.setup_completed", createdAt: at(DAYS.monday, "09:30") }]);
      const events = (await get({ from: DAYS.monday, to: DAYS.monday })).body.data.events;
      expect(events.map((e) => e.actor)).toEqual([null, null]);
      expect(events.find((e) => e.action === "staff.setup_completed").details).toBeNull();
    });

    it("o IP nunca sai pela leitura, mesmo nos eventos de entrada", async () => {
      await insert([{ action: "staff.login", actorStaffId: ctx.staff.owner.id, ip: "203.0.113.9", details: '{"recoveryCode":false}', createdAt: at(DAYS.monday, "10:00") }]);
      const res = await get({ from: DAYS.monday, to: DAYS.monday });
      expect(JSON.stringify(res.body)).not.toMatch(/203\.0\.113|"ip"/);
    });

    it("o perfil do autor permite dizer 'a recepcao apagou um bloqueio da proprietaria' (de ponta a ponta)", async () => {
      const block = await ctx.asOwner.post("/api/admin/blocks", {
        professionalId: ctx.clinic.professional.id,
        fromDate: DAYS.tuesday,
        toDate: DAYS.tuesday,
      });
      await ctx.asReception.delete(`/api/admin/blocks/${block.body.data.block.id}`);

      const events = (await get({ from: DAYS.monday, to: DAYS.monday })).body.data.events;
      const deleted = events.find((e) => e.action === "block.deleted");

      expect(deleted.actor).toMatchObject({ role: "RECEPTION", name: "Carla Recepcao" });
      expect(deleted.details).toEqual({ allDay: true, blockCreatedByRole: "OWNER" });
      expect(events.find((e) => e.action === "block.created").actor.role).toBe("OWNER");
    });

    it("recusas de entrada aparecem agregadas, e o bloqueio por tentativas quando acontece", async () => {
      await insert([
        { action: "staff.login_refused", entityId: ctx.staff.reception.id, details: '{"count":4}', createdAt: at(DAYS.monday, "10:00") },
        { action: "staff.lockout", entityId: ctx.staff.reception.id, details: '{"reason":"CODE_FAILURES"}', createdAt: at(DAYS.monday, "11:00") },
      ]);
      const events = (await get({ from: DAYS.monday, to: DAYS.monday })).body.data.events;
      expect(events.map((e) => [e.action, e.details])).toEqual([
        ["staff.lockout", { reason: "CODE_FAILURES" }],
        ["staff.login_refused", { count: 4 }],
      ]);
    });

    it("nada de dado pessoal nas respostas: nem e-mail, nem telefone, nem valor", async () => {
      await ctx.asOwner.post("/api/admin/finance/entries", { kind: "EXPENSE", amountCents: 987654, occurredOn: DAYS.monday, category: "Segredo" });
      const res = await get({ from: DAYS.monday, to: DAYS.monday });
      expect(JSON.stringify(res.body)).not.toMatch(/@example\.com|\+55|987654|Segredo/);
    });
  });

  describe("periodo", () => {
    it("filtra por dias INCLUSIVE no fuso da clinica; mais recentes primeiro", async () => {
      await insert([
        { createdAt: at("2030-03-09", "23:59"), entityId: "11111111-1111-4111-8111-111111111111" }, // ultimo dia, quase meia-noite local
        { createdAt: at("2030-03-10", "00:00"), entityId: "22222222-2222-4222-8222-222222222222" }, // dia seguinte
        { createdAt: at("2030-03-04", "00:00"), entityId: "33333333-3333-4333-8333-333333333333" }, // primeiro dia, meia-noite local
        { createdAt: at("2030-03-03", "23:59"), entityId: "44444444-4444-4444-8444-444444444444" }, // dia anterior
        { createdAt: at("2030-03-06", "12:00"), entityId: "55555555-5555-4555-8555-555555555555" },
      ]);

      const res = await get({ from: "2030-03-04", to: "2030-03-09" });

      expect(res.body.data.events.map((e) => e.entityId[0])).toEqual(["1", "5", "3"]);
    });

    it("um unico dia (from igual a to)", async () => {
      await insert([{ createdAt: at(DAYS.tuesday, "10:00") }, { createdAt: at(DAYS.monday, "10:00") }]);
      expect((await get({ from: DAYS.tuesday, to: DAYS.tuesday })).body.data.events).toHaveLength(1);
    });

    it("periodo vazio: lista vazia, sem cursor", async () => {
      const res = await get({ from: "2029-01-01", to: "2029-01-31" });
      expect(res.body.data).toMatchObject({ events: [], nextCursor: null });
    });

    it("422: data invalida, periodo invertido, mais de 366 dias, parametro extra, faltando datas", async () => {
      for (const params of [
        { from: "2030-02-30", to: "2030-03-01" },
        { from: "2030-03-02", to: "2030-03-01" },
        { from: "2029-01-01", to: "2030-01-02" }, // 367 dias
        { ...range, x: "1" },
        { from: "2030-03-01" },
        {},
      ]) {
        const res = await get(params);
        expect(res.status, JSON.stringify(params)).toBe(422);
        expect(res.body.error.details.every((d) => "field" in d && "message" in d)).toBe(true);
      }
      expect((await get({ from: "2029-01-01", to: "2030-01-01" })).status).toBe(200); // 366 dias
    });
  });

  describe("paginacao", () => {
    it("50 por pagina com cursor, sem repetir nem perder", async () => {
      await insert(
        Array.from({ length: 55 }, (_, i) => ({ createdAt: new Date(at(DAYS.monday, "08:00").getTime() + i * 60000) })),
      );

      const first = await get({ from: DAYS.monday, to: DAYS.monday });
      expect(first.body.data.events).toHaveLength(50);
      expect(typeof first.body.data.nextCursor).toBe("string");
      const second = await get({ from: DAYS.monday, to: DAYS.monday, cursor: first.body.data.nextCursor });
      expect(second.body.data.events).toHaveLength(5);
      expect(second.body.data.nextCursor).toBeNull();

      const ids = [...first.body.data.events, ...second.body.data.events].map((e) => e.id);
      expect(new Set(ids).size).toBe(55);
      const times = [...first.body.data.events, ...second.body.data.events].map((e) => e.createdAt);
      expect(times).toEqual([...times].sort().reverse());
    });

    it("eventos no mesmo instante nao se perdem entre paginas (desempate pelo id)", async () => {
      const same = at(DAYS.monday, "10:00");
      await insert(Array.from({ length: 52 }, () => ({ createdAt: same })));
      const first = await get({ from: DAYS.monday, to: DAYS.monday });
      const second = await get({ from: DAYS.monday, to: DAYS.monday, cursor: first.body.data.nextCursor });
      expect(new Set([...first.body.data.events, ...second.body.data.events].map((e) => e.id)).size).toBe(52);
    });

    it("422 para cursor invalido ou adulterado", async () => {
      for (const cursor of ["lixo", Buffer.from("2030-03-04T10:00:00Z|nao-uuid").toString("base64url"), Buffer.from("x|y|z").toString("base64url"), "A".repeat(200)]) {
        expect((await get({ ...range, cursor })).status, cursor).toBe(422);
      }
    });
  });

  describe("lista de acoes", () => {
    it("todo evento gravado pelo sistema tem uma acao conhecida (lista fechada) e nenhum detalhe fora do esquema", async () => {
      // Percorre alguns fluxos reais e confere os codigos gravados contra o registro.
      await ctx.asOwner.post("/api/admin/blocks", { professionalId: ctx.clinic.professional.id, fromDate: DAYS.tuesday, toDate: DAYS.tuesday });
      await ctx.asOwner.post("/api/admin/stock/items", { name: "Resina", quantity: 3 });
      await ctx.asOwner.post("/api/admin/finance/entries", { kind: "EXPENSE", amountCents: 100, occurredOn: DAYS.monday, category: "X" });
      const rows = await prisma.auditLog.findMany();
      expect(rows.map((r) => r.action).sort()).toEqual(["block.created", "finance.entry_created", "stock.item_created"]);
      for (const row of rows) {
        const definition = AUDIT_ACTIONS[row.action];
        expect(definition, row.action).toBeDefined();
        if (definition.details && row.details) expect(definition.details.safeParse(JSON.parse(row.details)).success).toBe(true);
      }
    });

    it("os codigos de acao seguem o formato dominio.acao e tem entidade declarada", () => {
      for (const [action, definition] of Object.entries(AUDIT_ACTIONS)) {
        expect(action).toMatch(/^[a-z]+\.[a-z_]+$/);
        expect(definition.entityType).toMatch(/^[a-z_]+$/);
      }
    });
  });

  it("a leitura nao altera o banco", async () => {
    await insert([{ createdAt: at(DAYS.monday, "10:00") }]);
    const before = JSON.stringify(await prisma.auditLog.findMany({ orderBy: { id: "asc" } }));
    await get({ from: DAYS.monday, to: DAYS.monday });
    expect(JSON.stringify(await prisma.auditLog.findMany({ orderBy: { id: "asc" } }))).toBe(before);
  });
});
