import cookieParser from "cookie-parser";
import express from "express";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { errorHandler } from "../../middlewares/errorHandler.js";
import { silentLogger } from "../../utils/logger.js";
import { makeApp, resetDb } from "../../../test/helpers.js";
import { makeClock, seedStaff, signInStaff, staffApi } from "../../../test/staff.js";
import { parseLoginInput } from "./staff.validator.js";
import { createRequireStaff, requirePermission } from "./staff.middleware.js";
import { PERMISSION_ROLES, hasPermission, permissionsFor } from "./staff.permissions.js";

// Matriz da secao 3.3 do plano do painel: permissao -> [proprietaria, recepcao].
const MATRIX = {
  "account.self": [true, true],
  "agenda.view": [true, true],
  "requests.review": [true, true],
  "offsite.create": [true, true],
  "offsite.outsideHours": [true, false],
  "offsite.review": [true, false],
  "offsite.withdraw": [false, true],
  "outcome.mark": [true, true],
  "outcome.reopen": [true, false],
  "appointments.cancel": [true, false],
  "blocks.manage": [true, true],
  "finance.manage": [true, false],
  "finance.view": [true, false],
  "indicators.view": [true, true],
  "stock.manage": [true, true],
  "staff.manage": [true, false],
  "audit.view": [true, false],
  "settings.manage": [true, false],
};

describe("mapa de permissoes", () => {
  it("bate com a matriz da especificacao, permissao por permissao", () => {
    expect(Object.keys(PERMISSION_ROLES).sort()).toEqual(Object.keys(MATRIX).sort());
    for (const [permission, [owner, reception]] of Object.entries(MATRIX)) {
      expect(hasPermission("OWNER", permission), `OWNER ${permission}`).toBe(owner);
      expect(hasPermission("RECEPTION", permission), `RECEPTION ${permission}`).toBe(reception);
    }
  });

  it("perfil ou permissao desconhecidos nao tem acesso (nega por padrao)", () => {
    expect(hasPermission("ADMIN", "account.self")).toBe(false);
    expect(hasPermission("OWNER", "inventada")).toBe(false);
    expect(hasPermission(undefined, "account.self")).toBe(false);
  });

  it("a recepcao nunca recebe permissao de dinheiro, equipe, auditoria ou configuracoes", () => {
    const reception = permissionsFor("RECEPTION");
    for (const forbidden of ["finance.view", "finance.manage", "staff.manage", "audit.view", "settings.manage"]) {
      expect(reception).not.toContain(forbidden);
    }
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
