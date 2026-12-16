import cookieParser from "cookie-parser";
import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { errorHandler } from "../../middlewares/errorHandler.js";
import { silentLogger } from "../../utils/logger.js";
import { makeApp, resetDb } from "../../../test/helpers.js";
import { makeClock, seedStaff, signInStaff, staffApi } from "../../../test/staff.js";
import { parseLoginInput } from "./staff.validator.js";
import { createRequireStaff, requirePermission } from "./staff.middleware.js";
import {
  ALL_PERMISSIONS,
  DEFAULT_RECEPTION_GRANTS,
  GRANTABLE_PERMISSIONS,
  NEVER_GRANTABLE_PERMISSIONS,
  OWNER_PERMISSIONS,
  RECEPTION_ALWAYS,
  effectivePermissions,
  hasPermission,
} from "./staff.permissions.js";

// Matriz das secoes 3.3 e 17.2 do plano do painel: permissao -> [proprietaria, recepcao SEM nenhuma
// liberacao]. A recepcao so ganha o resto por liberacao da proprietaria.
const MATRIX = {
  "account.self": [true, true],
  "agenda.view": [true, true],
  "requests.review": [true, false],
  "offsite.create": [true, false],
  "offsite.outsideHours": [true, false],
  "offsite.review": [true, false],
  "offsite.withdraw": [false, false],
  "outcome.mark": [true, false],
  "outcome.reopen": [true, false],
  "appointments.cancel": [true, false],
  "blocks.manage": [true, false],
  "finance.manage": [true, false],
  "finance.view": [true, false],
  "indicators.view": [true, false],
  "stock.manage": [true, false],
  "staff.manage": [true, false],
  "audit.view": [true, false],
  "settings.manage": [true, false],
  "anamnesis.view": [true, false],
  "anamnesis.fill": [true, false],
  "anamnesis.templates": [true, false],
};

describe("catalogo de permissoes", () => {
  it("bate com a matriz da especificacao, permissao por permissao", () => {
    expect([...ALL_PERMISSIONS].sort()).toEqual(Object.keys(MATRIX).sort());
    const owner = new Set(effectivePermissions({ role: "OWNER" }));
    const reception = new Set(effectivePermissions({ role: "RECEPTION", grants: [] }));
    for (const [permission, [forOwner, forReception]] of Object.entries(MATRIX)) {
      expect(owner.has(permission), `OWNER ${permission}`).toBe(forOwner);
      expect(reception.has(permission), `RECEPTION ${permission}`).toBe(forReception);
    }
  });

  it("os conjuntos fecham: 8 liberaveis, 6 padrao, de sempre e nunca liberaveis sem sobreposicao", () => {
    expect(GRANTABLE_PERMISSIONS).toHaveLength(8);
    expect(DEFAULT_RECEPTION_GRANTS).toEqual([
      "requests.review",
      "offsite.create",
      "outcome.mark",
      "blocks.manage",
      "stock.manage",
      "indicators.view",
    ]);
    for (const id of DEFAULT_RECEPTION_GRANTS) expect(GRANTABLE_PERMISSIONS).toContain(id);
    expect(RECEPTION_ALWAYS).toEqual(["account.self", "agenda.view"]);

    const groups = [RECEPTION_ALWAYS, GRANTABLE_PERMISSIONS, NEVER_GRANTABLE_PERMISSIONS];
    expect(groups.flat().sort()).toEqual([...ALL_PERMISSIONS].sort());
    expect(new Set(groups.flat()).size).toBe(ALL_PERMISSIONS.length);
    expect(NEVER_GRANTABLE_PERMISSIONS).toEqual(
      expect.arrayContaining(["finance.view", "finance.manage", "staff.manage", "audit.view", "settings.manage", "anamnesis.templates", "offsite.withdraw"]),
    );
  });

  it("a proprietaria tem o conjunto fixo, sem offsite.withdraw, e ignora as liberacoes", () => {
    const fixed = effectivePermissions({ role: "OWNER" });
    expect(fixed).toEqual([...OWNER_PERMISSIONS].sort());
    expect(fixed).not.toContain("offsite.withdraw");
    expect(fixed).toEqual(expect.arrayContaining(["anamnesis.view", "anamnesis.fill", "anamnesis.templates"]));
    expect(effectivePermissions({ role: "OWNER", grants: ["finance.view"] })).toEqual(fixed);
    expect(effectivePermissions({ role: "OWNER", grants: [] })).toEqual(fixed);
  });

  it("recepcao = as de sempre + as liberadas, ordenadas e sem repeticao", () => {
    expect(effectivePermissions({ role: "RECEPTION", grants: [] })).toEqual(["account.self", "agenda.view"]);
    expect(
      effectivePermissions({ role: "RECEPTION", grants: ["stock.manage", "requests.review", "stock.manage"] }),
    ).toEqual(["account.self", "agenda.view", "requests.review", "stock.manage"]);
    expect(effectivePermissions({ role: "RECEPTION", grants: DEFAULT_RECEPTION_GRANTS })).toEqual(
      [...RECEPTION_ALWAYS, ...DEFAULT_RECEPTION_GRANTS, "offsite.withdraw"].sort(),
    );
  });

  it("offsite.withdraw liga junto com offsite.create e nunca sozinha", () => {
    expect(effectivePermissions({ role: "RECEPTION", grants: ["offsite.create"] })).toEqual(
      ["account.self", "agenda.view", "offsite.create", "offsite.withdraw"],
    );
    expect(effectivePermissions({ role: "RECEPTION", grants: ["offsite.withdraw"] })).toEqual([
      "account.self",
      "agenda.view",
    ]);
  });

  it("anamnesis.fill sem anamnesis.view e descartada; com as duas, valem as duas", () => {
    expect(effectivePermissions({ role: "RECEPTION", grants: ["anamnesis.fill"] })).toEqual([
      "account.self",
      "agenda.view",
    ]);
    expect(effectivePermissions({ role: "RECEPTION", grants: ["anamnesis.view"] })).toEqual([
      "account.self",
      "agenda.view",
      "anamnesis.view",
    ]);
    expect(effectivePermissions({ role: "RECEPTION", grants: ["anamnesis.view", "anamnesis.fill"] })).toEqual([
      "account.self",
      "agenda.view",
      "anamnesis.fill",
      "anamnesis.view",
    ]);
  });

  it("linha fora das liberaveis (inserida a mao no banco) e ignorada", () => {
    const hostile = [...NEVER_GRANTABLE_PERMISSIONS, "inventada", "", null, 7];
    expect(effectivePermissions({ role: "RECEPTION", grants: hostile })).toEqual(["account.self", "agenda.view"]);
    expect(effectivePermissions({ role: "RECEPTION", grants: "finance.view" })).toEqual(["account.self", "agenda.view"]);
  });

  it("perfil desconhecido nao tem nada", () => {
    expect(effectivePermissions({ role: "ADMIN" })).toEqual([]);
    expect(effectivePermissions({ role: undefined })).toEqual([]);
  });

  it("hasPermission nega por padrao: id desconhecido, pessoa sem Set e permissao fora do Set", () => {
    const staff = { permissions: new Set(["agenda.view", "inventada"]) };
    expect(hasPermission(staff, "agenda.view")).toBe(true);
    expect(hasPermission(staff, "finance.view")).toBe(false);
    expect(hasPermission(staff, "inventada")).toBe(false); // fora do catalogo, mesmo no Set
    expect(hasPermission({ role: "OWNER" }, "agenda.view")).toBe(false); // so o Set vale, nunca o perfil
    expect(hasPermission({ permissions: ["agenda.view"] }, "agenda.view")).toBe(false);
    expect(hasPermission(undefined, "agenda.view")).toBe(false);
  });
});

describe("requireStaff e requirePermission", () => {
  let clock;
  let app;
  let miniApp;
  let ownerCookie;
  let receptionCookie;

  beforeEach(async () => {
    await resetDb();
    clock = makeClock();
    app = makeApp({ now: clock });
    ownerCookie = await signInStaff(app, await seedStaff({ role: "OWNER" }), clock);
    receptionCookie = await signInStaff(app, await seedStaff({ email: "recepcao@example.com" }), clock);

    // Rota de teste com a MESMA composicao das rotas reais: sessao -> permissao -> validacao.
    const requireStaff = createRequireStaff(app.locals.staffService.authenticate);
    miniApp = express();
    miniApp.use(express.json(), cookieParser());
    miniApp.post(
      "/dinheiro",
      requireStaff(),
      requirePermission("finance.manage"),
      (req, res) => {
        parseLoginInput(req.body); // 422 se o corpo for invalido
        res.json({ data: { ok: true } });
      },
    );
    miniApp.use(errorHandler(silentLogger));
  });

  it("anonimo -> 401; perfil sem permissao -> 403 sem nenhum dado; permitido -> 2xx", async () => {
    const valid = { email: "a@example.com", password: "x", code: "000000" };
    const anonymous = await request(miniApp).post("/dinheiro").send(valid);
    const forbidden = await request(miniApp).post("/dinheiro").set("Cookie", receptionCookie).send(valid);
    const allowed = await request(miniApp).post("/dinheiro").set("Cookie", ownerCookie).send(valid);

    expect(anonymous.status).toBe(401);
    expect(forbidden.status).toBe(403);
    expect(forbidden.body).toEqual({
      error: { code: "FORBIDDEN", message: "Sem permissão para esta ação." },
    });
    expect(allowed.status).toBe(200);
  });

  it("a permissao e conferida ANTES da validacao: corpo invalido da recepcao da 403, nao 422", async () => {
    const asReception = await request(miniApp).post("/dinheiro").set("Cookie", receptionCookie).send({ lixo: 1 });
    const asOwner = await request(miniApp).post("/dinheiro").set("Cookie", ownerCookie).send({ lixo: 1 });

    expect(asReception.status).toBe(403);
    expect(asOwner.status).toBe(422);
  });

  it("matriz das rotas de conta: anonimo 401, os dois perfis passam pela autorizacao", async () => {
    const routes = [
      ["get", "/api/admin/auth/me"],
      ["post", "/api/admin/auth/password"],
      ["post", "/api/admin/auth/recovery-codes"],
      ["post", "/api/admin/auth/sessions/revoke-others"],
    ];
    for (const [method, path] of routes) {
      const anonymous = await staffApi(app)[method](path, {});
      expect(anonymous.status, `anonimo ${path}`).toBe(401);
      for (const cookie of [ownerCookie, receptionCookie]) {
        const res = await staffApi(app, cookie)[method](path, {});
        expect([200, 422], `${path}: nem 401 nem 403`).toContain(res.status);
      }
    }
  });
});

describe("liberacoes por pessoa: relidas do banco a cada requisicao", () => {
  let clock;
  let app;
  let reception;
  let cookie;

  beforeEach(async () => {
    await resetDb();
    clock = makeClock();
    app = makeApp({ now: clock });
    reception = await seedStaff({ email: "recepcao@example.com", grants: ["stock.manage"] });
    cookie = await signInStaff(app, reception, clock);
  });

  const stock = () => staffApi(app, cookie).get("/api/admin/stock/items");
  const grant = (permission) =>
    prisma.staffPermissionGrant.create({ data: { staffUserId: reception.id, permission } });

  it("liberacao revogada no banco: a PROXIMA requisicao da 403, sem novo login", async () => {
    expect((await stock()).status).toBe(200);

    await prisma.staffPermissionGrant.deleteMany({ where: { staffUserId: reception.id } });

    const res = await stock();
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: { code: "FORBIDDEN", message: "Sem permissão para esta ação." } });
  });

  it("liberacao nova no banco: a proxima requisicao da 200, sem novo login", async () => {
    expect((await staffApi(app, cookie).get("/api/admin/indicators?month=2031-03")).status).toBe(403);

    await grant("indicators.view");

    expect((await staffApi(app, cookie).get("/api/admin/indicators?month=2031-03")).status).toBe(200);
  });

  it("GET /auth/me devolve a lista EFETIVA (ordenada) e acompanha a tabela", async () => {
    const before = await staffApi(app, cookie).get("/api/admin/auth/me");
    expect(before.body.data.permissions).toEqual(["account.self", "agenda.view", "stock.manage"]);

    await grant("offsite.create");
    await grant("anamnesis.fill"); // sem anamnesis.view: descartada

    const after = await staffApi(app, cookie).get("/api/admin/auth/me");
    expect(after.body.data.permissions).toEqual([
      "account.self",
      "agenda.view",
      "offsite.create",
      "offsite.withdraw",
      "stock.manage",
    ]);
  });

  it("linha de permissao nunca liberavel inserida a mao e ignorada: continua 403 em /finance", async () => {
    await grant("finance.view");
    await grant("staff.manage");

    const finance = await staffApi(app, cookie).get("/api/admin/finance/dashboard");
    const team = await staffApi(app, cookie).get("/api/admin/staff");
    expect(finance.status).toBe(403);
    expect(team.status).toBe(403);
    const me = await staffApi(app, cookie).get("/api/admin/auth/me");
    expect(me.body.data.permissions).not.toContain("finance.view");
  });

  it("a proprietaria nao le a tabela: tem o conjunto fixo mesmo sem linha alguma", async () => {
    const owner = await seedStaff({ role: "OWNER", email: "dona@example.com" });
    const ownerCookie = await signInStaff(app, owner, clock);
    expect(await prisma.staffPermissionGrant.count({ where: { staffUserId: owner.id } })).toBe(0);

    const me = await staffApi(app, ownerCookie).get("/api/admin/auth/me");
    expect(me.body.data.permissions).toEqual([...OWNER_PERMISSIONS].sort());
  });
});
