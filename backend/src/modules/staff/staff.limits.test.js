import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { makeApp, resetDb } from "../../../test/helpers.js";
import { ADMIN_ORIGIN, adminPost, makeClock, seedStaff } from "../../../test/staff.js";
import { DEFAULT_LIMITS } from "../../middlewares/rateLimiters.js";

// Secao 8.10, limites por IP em memoria do painel que nao tinham teste: `adminApi` (geral, 1000 por
// 15 min) e `adminSetup` (primeiro acesso, 10 por 15 min: o que protege o convite contra palpites).
// Os outros (`adminLogin`, `adminWrite`, `offsiteCreate`) ja tem teste no modulo deles.
describe("limites por IP do painel (secao 8.10)", () => {
  let clock;

  beforeEach(async () => {
    await resetDb();
    clock = makeClock();
  });

  const fakeToken = "A".repeat(43);

  describe("adminSetup: primeiro acesso", () => {
    it("depois do limite, /setup/start e /setup/complete respondem 429 TOO_MANY_REQUESTS com Retry-After", async () => {
      const app = makeApp({ now: clock, limits: { adminSetup: { limit: 2 } } });

      const first = await adminPost(app, "/api/admin/setup/start", { token: fakeToken });
      const second = await adminPost(app, "/api/admin/setup/complete", {
        token: fakeToken,
        password: "uma-senha-longa-123",
        code: "123456",
      });
      const blocked = await adminPost(app, "/api/admin/setup/start", { token: fakeToken });

      expect(first.status).toBe(400);
      expect(first.body.error.code).toBe("INVALID_SETUP_TOKEN");
      expect(second.status).toBe(400);
      expect(blocked.status).toBe(429);
      expect(blocked.body.error.code).toBe("TOO_MANY_REQUESTS");
      expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
      // Nao revela nada do convite: o corpo do 429 e o generico.
      expect(JSON.stringify(blocked.body)).not.toMatch(/convite|token/i);
    });

    it("o limite e do primeiro acesso: o login e o resto do painel continuam atendendo o mesmo IP", async () => {
      const app = makeApp({ now: clock, limits: { adminSetup: { limit: 1 } } });
      const staff = await seedStaff();

      await adminPost(app, "/api/admin/setup/start", { token: fakeToken });
      expect((await adminPost(app, "/api/admin/setup/start", { token: fakeToken })).status).toBe(429);

      const login = await adminPost(app, "/api/admin/auth/login", {
        email: staff.email,
        password: staff.password,
        code: staff.codeAt(clock()),
      });
      expect(login.status).toBe(200);
    });
  });

  describe("adminApi: geral do painel", () => {
    it("depois do limite, qualquer rota do painel responde 429 TOO_MANY_REQUESTS com Retry-After", async () => {
      const app = makeApp({ now: clock, limits: { adminApi: { limit: 3 } } });

      for (let i = 0; i < 3; i += 1) {
        expect((await request(app).get("/api/admin/auth/me")).status).toBe(401);
      }
      const blocked = await request(app).get("/api/admin/auth/me");

      expect(blocked.status).toBe(429);
      expect(blocked.body.error.code).toBe("TOO_MANY_REQUESTS");
      expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
      // O limite vem antes da checagem de Origin e de tudo: uma escrita tambem e barrada.
      const write = await request(app).post("/api/admin/auth/logout").set("Origin", ADMIN_ORIGIN);
      expect(write.status).toBe(429);
    });

    const statuses = async (app, path, times) => {
      const found = [];
      for (let i = 0; i < times; i += 1) found.push((await request(app).get(path)).status);
      return found;
    };

    it("o limite do painel nao gasta a cota do site", async () => {
      const app = makeApp({ now: clock, limits: { adminApi: { limit: 2 }, api: { limit: 2 } } });

      expect(await statuses(app, "/api/admin/auth/me", 3)).toEqual([401, 401, 429]);
      expect(await statuses(app, "/api/health", 3)).toEqual([200, 200, 429]);
    });

    it("o limite do site nao gasta a cota do painel", async () => {
      const app = makeApp({ now: clock, limits: { adminApi: { limit: 2 }, api: { limit: 2 } } });

      expect(await statuses(app, "/api/health", 3)).toEqual([200, 200, 429]);
      expect(await statuses(app, "/api/admin/auth/me", 3)).toEqual([401, 401, 429]);
    });

    // A equipe (proprietaria e recepcao) sai pelo mesmo IP da clinica e soma no mesmo contador. Com
    // 300 por 15 min o painel inteiro caiu duas vezes no QA; o abuso e segurado pelos limites
    // especificos (login, setup, escrita, registro por fora), nao por este.
    describe("valor padrao", () => {
      it("o padrao do painel e 1000 por 15 min por IP, e nao volta a 300", () => {
        expect(DEFAULT_LIMITS.adminApi).toEqual({ windowMs: 15 * 60 * 1000, limit: 1000 });
      });

      it("o app sem override usa o padrao: o cabecalho RateLimit informa 1000 por 900 s", async () => {
        // `undefined` no override tira o valor alto que o makeApp poe nos testes.
        const app = makeApp({ now: clock, limits: { adminApi: undefined } });

        const res = await request(app).get("/api/admin/auth/me");

        expect(res.status).toBe(401);
        expect(res.headers["ratelimit-policy"]).toBe("1000;w=900");
        expect(res.headers.ratelimit).toMatch(/^limit=1000, remaining=999, reset=\d+$/);
      });

      it("a subida do painel nao mexe nos outros limites por IP", () => {
        expect(DEFAULT_LIMITS.api).toEqual({ windowMs: 15 * 60 * 1000, limit: 300 });
        expect(DEFAULT_LIMITS.adminLogin).toEqual({ windowMs: 15 * 60 * 1000, limit: 10 });
        expect(DEFAULT_LIMITS.adminSetup).toEqual({ windowMs: 15 * 60 * 1000, limit: 10 });
        expect(DEFAULT_LIMITS.adminWrite).toEqual({ windowMs: 60 * 60 * 1000, limit: 120 });
        expect(DEFAULT_LIMITS.offsiteCreate).toEqual({ windowMs: 60 * 60 * 1000, limit: 10 });
      });
    });
  });
});
