import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { setupAgenda } from "../../../test/agenda.js";
import { seedStaff } from "../../../test/staff.js";
import { DEFAULT_RECEPTION_GRANTS } from "./staff.permissions.js";

const STAFF = "/api/admin/staff";
const DEFAULT_LIST = [...DEFAULT_RECEPTION_GRANTS].sort();

describe("permissoes por pessoa (/api/admin/staff/:id/permissions)", () => {
  let ctx;
  let target;

  beforeEach(async () => {
    ctx = await setupAgenda();
    target = ctx.staff.reception;
  });

  // Cada chamada usa um passo TOTP novo da proprietaria.
  const code = () => {
    ctx.clock.advance(30_000);
    return ctx.staff.owner.codeAt(ctx.clock());
  };
  const url = (id = target.id) => `${STAFF}/${id}/permissions`;
  const put = (permissions, extra = {}, who = ctx.asOwner, id = target.id) =>
    who.put(url(id), { permissions, reauthCode: code(), ...extra });
  const stored = async (id = target.id) =>
    (await prisma.staffPermissionGrant.findMany({ where: { staffUserId: id }, select: { permission: true } }))
      .map((row) => row.permission)
      .sort();
  const audits = () => prisma.auditLog.findMany({ where: { action: "staff.permissions_changed" } });

  describe("GET /staff/:id/permissions", () => {
    it("devolve o estado de agora (as liberaveis ligadas, em ordem alfabetica)", async () => {
      const res = await ctx.asOwner.get(url());
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({ staffId: target.id, permissions: DEFAULT_LIST });
    });

    it("403 na propria conta e na proprietaria; 404 inexistente; 403 para a recepcao; 401 anonimo", async () => {
      expect((await ctx.asOwner.get(url(ctx.staff.owner.id))).status).toBe(403);
      expect((await ctx.asOwner.get(url("00000000-0000-4000-8000-000000000000"))).status).toBe(404);
      expect((await ctx.asReception.get(url())).status).toBe(403);
      expect((await ctx.anonymous.get(url())).status).toBe(401);
    });
  });

  describe("PUT /staff/:id/permissions", () => {
    it("grava o conjunto inteiro, audita o que ligou e desligou e devolve a pessoa", async () => {
      const res = await put(["anamnesis.view", "stock.manage", "requests.review"]);

      expect(res.status).toBe(200);
      expect(res.body.data.staff).toMatchObject({ id: target.id, role: "RECEPTION" });
      expect(res.body.data.staff.permissions).toEqual(["anamnesis.view", "requests.review", "stock.manage"]);
      expect(await stored()).toEqual(["anamnesis.view", "requests.review", "stock.manage"]);

      const [row] = await audits();
      expect(row).toMatchObject({ entityType: "staff_user", entityId: target.id, actorStaffId: ctx.staff.owner.id });
      expect(JSON.parse(row.details)).toEqual({
        granted: ["anamnesis.view"],
        revoked: ["blocks.manage", "indicators.view", "offsite.create", "outcome.mark"],
      });
    });

    it("vale na hora: a pessoa perde a rota revogada na proxima requisicao e ganha a nova", async () => {
      expect((await ctx.asReception.get("/api/admin/stock/items")).status).toBe(200);
      expect((await ctx.asReception.get("/api/admin/anamnesis/templates")).status).not.toBe(200);

      await put(["anamnesis.view", "anamnesis.fill"]);

      expect((await ctx.asReception.get("/api/admin/stock/items")).status).toBe(403);
      const me = await ctx.asReception.get("/api/admin/auth/me");
      expect(me.body.data.permissions).toEqual(["account.self", "agenda.view", "anamnesis.fill", "anamnesis.view"]);
    });

    it("sem diferenca: 200, sem auditoria e sem mexer na tabela (o codigo foi gasto)", async () => {
      const res = await put(DEFAULT_LIST);
      expect(res.status).toBe(200);
      expect(await audits()).toHaveLength(0);
      expect(await stored()).toEqual(DEFAULT_LIST);
    });

    it("lista vazia desliga tudo (so as de sempre ficam)", async () => {
      const res = await put([]);
      expect(res.status).toBe(200);
      expect(res.body.data.staff.permissions).toEqual([]);
      expect(await stored()).toEqual([]);
    });

    it("offsite.create guarda so a si mesma: offsite.withdraw e derivada, nunca gravada", async () => {
      await put(["offsite.create"]);
      expect(await stored()).toEqual(["offsite.create"]);
      const me = await ctx.asReception.get("/api/admin/auth/me");
      expect(me.body.data.permissions).toContain("offsite.withdraw");
    });

    it("422 para cada nunca liberavel, offsite.withdraw sozinha e permissao inventada; nada muda e o codigo NAO e gasto", async () => {
      const bad = [
        "finance.view",
        "finance.manage",
        "staff.manage",
        "audit.view",
        "settings.manage",
        "offsite.review",
        "offsite.outsideHours",
        "outcome.reopen",
        "appointments.cancel",
        "anamnesis.templates",
        "offsite.withdraw",
        "account.self",
        "inventada",
      ];
      const spare = code();
      for (const permission of bad) {
        const res = await ctx.asOwner.put(url(), { permissions: [permission], reauthCode: spare });
        expect(res.status, permission).toBe(422);
      }
      expect(await stored()).toEqual(DEFAULT_LIST);
      // O mesmo codigo ainda serve: nenhum 422 chegou a consumi-lo.
      const ok = await ctx.asOwner.put(url(), { permissions: ["stock.manage"], reauthCode: spare });
      expect(ok.status).toBe(200);
    });

    it("422: repeticao, anamnesis.fill sem anamnesis.view, campo a mais, corpo sem lista", async () => {
      expect((await put(["stock.manage", "stock.manage"])).status).toBe(422);
      expect((await put(["anamnesis.fill"])).status).toBe(422);
      expect((await put(["anamnesis.fill", "stock.manage"])).status).toBe(422);
      expect((await put(["stock.manage"], { staffId: "x" })).status).toBe(422);
      expect((await ctx.asOwner.put(url(), { reauthCode: code() })).status).toBe(422);
      expect(await stored()).toEqual(DEFAULT_LIST);
    });

    it("sem codigo ou com codigo errado: 401 REAUTH_FAILED e nada muda", async () => {
      const wrong = await ctx.asOwner.put(url(), { permissions: [], reauthCode: "000000" });
      expect(wrong.status).toBe(401);
      expect(wrong.body.error.code).toBe("REAUTH_FAILED");
      const recovery = await ctx.asOwner.put(url(), {
        permissions: [],
        reauthCode: ctx.staff.owner.recoveryCodes[0],
      });
      expect(recovery.status).toBe(401);
      const missing = await ctx.asOwner.put(url(), { permissions: [] });
      expect(missing.status).toBe(422);
      expect(await stored()).toEqual(DEFAULT_LIST);
      expect(await audits()).toHaveLength(0);
    });

    it("alvo: a propria conta e a proprietaria dao 403; inexistente 404, antes de gastar o codigo", async () => {
      const spare = code();
      const ownSelf = await ctx.asOwner.put(url(ctx.staff.owner.id), { permissions: [], reauthCode: spare });
      expect(ownSelf.status).toBe(403);
      const missing = await ctx.asOwner.put(url("00000000-0000-4000-8000-000000000000"), {
        permissions: [],
        reauthCode: spare,
      });
      expect(missing.status).toBe(404);
      expect((await ctx.asOwner.put(url(), { permissions: [], reauthCode: spare })).status).toBe(200);
    });

    it("a recepcao nao altera permissoes (nem a propria): 403 sem nada gravado", async () => {
      const res = await ctx.asReception.put(url(), { permissions: ["anamnesis.view"], reauthCode: "123456" });
      expect(res.status).toBe(403);
      const self = await ctx.asReception.put(url(), { permissions: ["anamnesis.view"], reauthCode: "123456" });
      expect(self.status).toBe(403);
      expect(await stored()).toEqual(DEFAULT_LIST);
    });

    it("conta desativada pode ser alterada", async () => {
      const disabled = await seedStaff({ disabled: true, email: "desativada@example.com", grants: [] });
      const res = await put(["stock.manage"], {}, ctx.asOwner, disabled.id);
      expect(res.status).toBe(200);
      expect(await stored(disabled.id)).toEqual(["stock.manage"]);
    });

    it("dois salvamentos seguidos: cada um audita a PROPRIA diferenca, lida depois da trava", async () => {
      await put(["stock.manage"]);
      await put(["indicators.view", "stock.manage"]);

      const rows = (await audits()).map((row) => JSON.parse(row.details));
      expect(rows).toHaveLength(2);
      expect(rows).toContainEqual({
        granted: [],
        revoked: ["blocks.manage", "indicators.view", "offsite.create", "outcome.mark", "requests.review"],
      });
      expect(rows).toContainEqual({ granted: ["indicators.view"], revoked: [] });
      expect(await stored()).toEqual(["indicators.view", "stock.manage"]);
    });
  });

  describe("GET /staff com permissions", () => {
    it("null na proprietaria; na recepcao, as liberaveis ligadas em ordem alfabetica", async () => {
      await prisma.staffPermissionGrant.create({
        data: { staffUserId: ctx.staff.otherReception.id, permission: "anamnesis.view" },
      });
      await prisma.staffPermissionGrant.create({
        data: { staffUserId: ctx.staff.otherReception.id, permission: "finance.view" }, // ignorada
      });
      const list = (await ctx.asOwner.get(STAFF)).body.data.staff;
      const byId = Object.fromEntries(list.map((s) => [s.id, s]));

      expect(byId[ctx.staff.owner.id].permissions).toBeNull();
      expect(byId[ctx.staff.reception.id].permissions).toEqual(DEFAULT_LIST);
      expect(byId[ctx.staff.otherReception.id].permissions).toEqual(["anamnesis.view", ...DEFAULT_LIST].sort());
    });
  });

  describe("convite, desativar e redefinir acesso", () => {
    const invite = () =>
      ctx.asOwner.post(STAFF, { name: "Nova Pessoa", email: "nova@example.com", reauthCode: code() });

    it("o convite grava as seis liberacoes padrao (sem anamnese) na mesma transacao", async () => {
      const res = await invite();
      expect(res.status).toBe(201);
      expect(res.body.data.staff.permissions).toEqual(DEFAULT_LIST);
      expect(await stored(res.body.data.staff.id)).toEqual(DEFAULT_LIST);
    });

    it("desativar remove anamnesis.view e fill, mantem as outras e audita em staff.permissions_changed", async () => {
      await put([...DEFAULT_LIST, "anamnesis.view", "anamnesis.fill"]);

      const res = await ctx.asOwner.post(`${STAFF}/${target.id}/disable`, { reauthCode: code() });

      expect(res.status).toBe(200);
      expect(await stored()).toEqual(DEFAULT_LIST);
      expect(res.body.data.staff.permissions).toEqual(DEFAULT_LIST);
      const last = (await audits()).map((row) => JSON.parse(row.details));
      expect(last).toContainEqual({ granted: [], revoked: ["anamnesis.fill", "anamnesis.view"] });
    });

    it("redefinir o acesso remove as duas de anamnese e mantem as outras", async () => {
      await put([...DEFAULT_LIST, "anamnesis.view"]);

      const res = await ctx.asOwner.post(`${STAFF}/${target.id}/reset-access`, { reauthCode: code() });

      expect(res.status).toBe(200);
      expect(await stored()).toEqual(DEFAULT_LIST);
      expect((await audits()).map((row) => JSON.parse(row.details))).toContainEqual({
        granted: [],
        revoked: ["anamnesis.view"],
      });
    });

    it("sem liberacao de anamnese, desativar e redefinir nao gravam auditoria de permissao", async () => {
      await ctx.asOwner.post(`${STAFF}/${target.id}/disable`, { reauthCode: code() });
      await ctx.asOwner.post(`${STAFF}/${target.id}/reset-access`, { reauthCode: code() });
      expect(await audits()).toHaveLength(0);
      expect(await stored()).toEqual(DEFAULT_LIST);
    });
  });
});
