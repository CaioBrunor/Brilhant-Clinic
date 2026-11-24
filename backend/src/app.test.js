import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "./database/prisma.js";
import { createLogger } from "./utils/logger.js";
import {
  ORIGIN,
  cookieFrom,
  get,
  loginUser,
  makeApp,
  post,
  registerUser,
  resetDb,
  tokenFrom,
  validUser,
} from "../test/helpers.js";

describe("app: cabecalhos, origem, content-type e erros", () => {
  const app = makeApp();
  beforeEach(resetDb);

  describe("GET /api/health", () => {
    it("200 em JSON padronizado", async () => {
      const res = await get(app, "/api/health");
      expect(res.status).toBe(200);
      expect(res.body).toEqual({ data: { status: "ok" } });
    });

    it("no-store, helmet, CSP da API e sem X-Powered-By", async () => {
      const res = await get(app, "/api/health");
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(res.headers["x-powered-by"]).toBeUndefined();
      expect(res.headers["x-content-type-options"]).toBe("nosniff");
      expect(res.headers["content-security-policy"]).toBe(
        "default-src 'none';frame-ancestors 'none'",
      );
      expect(res.headers["referrer-policy"]).toBeDefined();
      expect(res.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
    });

    it("nao ha CORS: nenhuma resposta libera origem", async () => {
      const res = await get(app, "/api/health", { Origin: "https://outro-site.example" });
      expect(res.headers["access-control-allow-origin"]).toBeUndefined();

      const preflight = await request(app)
        .options("/api/auth/login")
        .set("Origin", ORIGIN)
        .set("Access-Control-Request-Method", "POST");
      expect(preflight.headers["access-control-allow-origin"]).toBeUndefined();
    });

    it("no-store tambem nas respostas de erro e de login", async () => {
      expect((await get(app, "/api/nao-existe")).headers["cache-control"]).toBe("no-store");
      await registerUser(app);
      expect((await loginUser(app)).headers["cache-control"]).toBe("no-store");
    });
  });

  describe("checagem de Origin / Sec-Fetch-Site", () => {
    const body = { email: validUser.email, password: validUser.password };
    const send = (headers) => request(app).post("/api/auth/login").set(headers).send(body);

    it("403 com Origin de outro site", async () => {
      const res = await send({ Origin: "https://evil.example" });
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("FORBIDDEN_ORIGIN");
    });

    it("403 com Origin 'null'", async () => {
      expect((await send({ Origin: "null" })).status).toBe(403);
    });

    it("403 sem Origin e sem Sec-Fetch-Site", async () => {
      expect((await send({})).status).toBe(403);
    });

    it("403 sem Origin com Sec-Fetch-Site cross-site ou same-site", async () => {
      expect((await send({ "Sec-Fetch-Site": "cross-site" })).status).toBe(403);
      expect((await send({ "Sec-Fetch-Site": "same-site" })).status).toBe(403);
    });

    it("passa com Origin correto, ou sem Origin com same-origin / none", async () => {
      expect((await send({ Origin: ORIGIN })).status).not.toBe(403);
      expect((await send({ "Sec-Fetch-Site": "same-origin" })).status).not.toBe(403);
      expect((await send({ "Sec-Fetch-Site": "none" })).status).not.toBe(403);
    });

    it("login com credenciais corretas, mas Origin externo, nao cria sessao nem cookie", async () => {
      await registerUser(app);
      const res = await send({ Origin: "https://evil.example" });
      expect(res.status).toBe(403);
      expect(res.headers["set-cookie"]).toBeUndefined();
      expect(await prisma.session.count()).toBe(0);
    });

    it("o cadastro e o logout tambem exigem Origin valido", async () => {
      const register = await request(app)
        .post("/api/auth/register")
        .set("Origin", "https://evil.example")
        .send(validUser);
      const logout = await request(app).post("/api/auth/logout").set("Origin", "https://evil.example");
      expect(register.status).toBe(403);
      expect(logout.status).toBe(403);
      expect(await prisma.user.count()).toBe(0);
    });

    it("GET nao exige Origin", async () => {
      expect((await request(app).get("/api/health")).status).toBe(200);
    });
  });

  describe("Content-Type e corpo", () => {
    it("415 para text/plain, urlencoded e multipart com corpo", async () => {
      const plain = await post(app, "/api/auth/login", "email=a&password=b", { "Content-Type": "text/plain" });
      const form = await request(app)
        .post("/api/auth/login")
        .set("Origin", ORIGIN)
        .type("form")
        .send({ email: "a@example.com", password: "xxxxxxxxxx" });
      const multipart = await request(app)
        .post("/api/auth/login")
        .set("Origin", ORIGIN)
        .field("email", "a@example.com");

      expect(plain.status).toBe(415);
      expect(form.status).toBe(415);
      expect(multipart.status).toBe(415);
      expect(plain.body.error.code).toBe("UNSUPPORTED_MEDIA_TYPE");
    });

    it("aceita application/json com charset", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .set("Origin", ORIGIN)
        .set("Content-Type", "application/json; charset=utf-8")
        .send(JSON.stringify({ email: "a@example.com", password: "xxxxxxxxxx" }));
      expect(res.status).toBe(401);
    });

    it("415 (e nao 500) para charset diferente de utf-8", async () => {
      const res = await request(app)
        .post("/api/auth/login")
        .set("Origin", ORIGIN)
        .set("Content-Type", "application/json; charset=latin1")
        .send(JSON.stringify({ email: "a@example.com", password: "xxxxxxxxxx" }));
      expect(res.status).toBe(415);
      expect(res.body.error.code).toBe("BAD_REQUEST");
      expect(JSON.stringify(res.body)).not.toMatch(/charset|latin1|stack/i);
    });

    it("413 para corpo acima de 10 kB", async () => {
      const res = await post(app, "/api/auth/register", { ...validUser, name: "a".repeat(11 * 1024) });
      expect(res.status).toBe(413);
      expect(res.body.error.code).toBe("PAYLOAD_TOO_LARGE");
    });

    it("400 para JSON malformado e 422 para JSON que nao e objeto", async () => {
      const malformed = await request(app)
        .post("/api/auth/login")
        .set("Origin", ORIGIN)
        .set("Content-Type", "application/json")
        .send("{nao-e-json");
      const array = await post(app, "/api/auth/login", []);

      expect(malformed.status).toBe(400);
      expect(malformed.body.error.code).toBe("INVALID_JSON");
      expect(array.status).toBe(422);
    });
  });

  describe("erros", () => {
    it("rota inexistente responde 404 em JSON, sem stack", async () => {
      const res = await get(app, "/api/nao-existe");
      expect(res.status).toBe(404);
      expect(res.body).toEqual({ error: { code: "NOT_FOUND", message: "Recurso não encontrado." } });
      expect(res.type).toBe("application/json");

      const outside = await get(app, "/qualquer-coisa");
      expect(outside.status).toBe(404);
      expect(outside.type).toBe("application/json");
    });
  });

  describe("limite por IP", () => {
    it("login: conta so as falhas e responde 429 com Retry-After", async () => {
      const limited = makeApp({ limits: { login: { limit: 3 } } });
      await registerUser(limited);

      // Sucessos nao contam.
      for (let i = 0; i < 5; i += 1) expect((await loginUser(limited)).status).toBe(200);

      for (let i = 0; i < 3; i += 1) {
        expect((await loginUser(limited, { password: "senha-errada-123" })).status).toBe(401);
      }
      const res = await loginUser(limited, { password: "senha-errada-123" });
      expect(res.status).toBe(429);
      expect(res.body.error.code).toBe("TOO_MANY_REQUESTS");
      expect(Number(res.headers["retry-after"])).toBeGreaterThan(0);
      expect(res.headers["ratelimit"] ?? res.headers["ratelimit-policy"]).toBeDefined();
      expect(res.headers["x-ratelimit-limit"]).toBeUndefined();
    });

    it("cadastro: limite proprio por IP", async () => {
      const limited = makeApp({ limits: { register: { limit: 2 } } });
      expect((await registerUser(limited)).status).toBe(202);
      expect((await registerUser(limited)).status).toBe(202);
      const res = await registerUser(limited);
      expect(res.status).toBe(429);
      expect(res.headers["retry-after"]).toBeDefined();
    });

    it("limite geral de /api", async () => {
      const limited = makeApp({ limits: { api: { limit: 2 } } });
      expect((await get(limited, "/api/health")).status).toBe(200);
      expect((await get(limited, "/api/health")).status).toBe(200);
      expect((await get(limited, "/api/health")).status).toBe(429);
    });
  });

  describe("logs", () => {
    it("nao registram corpo, e-mail, telefone, senha, cookie, token nem IP", async () => {
      const lines = [];
      const logged = makeApp({ logger: createLogger((line) => lines.push(line)) });

      await registerUser(logged);
      const login = await loginUser(logged);
      const token = tokenFrom(login);
      await get(logged, "/api/auth/me", { Cookie: cookieFrom(login) });
      await loginUser(logged, { password: "senha-errada-123" });
      await post(logged, "/api/auth/logout", undefined, { Cookie: cookieFrom(login) });

      const text = lines.join("\n");
      expect(lines.length).toBeGreaterThanOrEqual(5);
      for (const secret of [
        validUser.email,
        validUser.phone,
        "5583988081231",
        validUser.password,
        "senha-errada-123",
        token,
        "Maria",
        "127.0.0.1",
        "::1",
      ]) {
        expect(text).not.toContain(secret);
      }

      const entry = JSON.parse(lines[0]);
      expect(Object.keys(entry).sort()).toEqual(
        ["durationMs", "event", "level", "method", "requestId", "route", "status", "time"].sort(),
      );
      const meLine = lines.map((l) => JSON.parse(l)).find((l) => l.route === "/api/auth/me");
      expect(meLine.userId).toMatch(/^[0-9a-f-]{36}$/);
    });
  });
});
