// Modo producao do painel. Cada arquivo de teste tem seu proprio registro de modulos, entao
// definir o ambiente aqui, antes dos imports dinamicos, nao afeta os demais arquivos.
import { randomBytes } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const APP = "https://clinica.example";
const ADMIN = "https://painel.clinica.example";
const saved = { ...process.env };

describe("painel em modo producao", () => {
  let app;
  let seeded;
  let now;

  const login = (headers = {}) =>
    request(app)
      .post("/api/admin/auth/login")
      .set("Origin", ADMIN)
      .set(headers)
      .send({ email: seeded.email, password: seeded.password, code: seeded.codeAt(now()) });

  beforeAll(async () => {
    Object.assign(process.env, {
      NODE_ENV: "production",
      BCRYPT_COST: "12",
      APP_ORIGIN: APP,
      ADMIN_ORIGIN: ADMIN,
      TRUST_PROXY_HOPS: "0",
      // Em producao a API recusa a chave de anamnese dos testes: uma chave sorteada so deste arquivo.
      ANAMNESIS_KEY: randomBytes(32).toString("base64url"),
    });
    const { createApp } = await import("../../app.js");
    const { silentLogger } = await import("../../utils/logger.js");
    const { makeClock, seedStaff } = await import("../../../test/staff.js");
    const { resetDb } = await import("../../../test/helpers.js");
    await resetDb();
    now = makeClock();
    seeded = await seedStaff({ role: "OWNER" });
    app = createApp({
      logger: silentLogger,
      now,
      limits: { adminApi: { limit: 1000 }, adminLogin: { limit: 1000 }, api: { limit: 1000 } },
    });
  });

  afterAll(async () => {
    const { resetDb } = await import("../../../test/helpers.js");
    await resetDb();
    process.env = saved;
  });

  it("cookie __Host-admin_sid com Secure, HttpOnly, SameSite=Strict, Path=/ e sem Domain nem Max-Age", async () => {
    const res = await login();

    expect(res.status).toBe(200);
    const raw = res.headers["set-cookie"][0];
    expect(raw).toMatch(/^__Host-admin_sid=[A-Za-z0-9_-]{43};/);
    expect(raw).toContain("Secure");
    expect(raw).toContain("HttpOnly");
    expect(raw).toContain("SameSite=Strict");
    expect(raw).toContain("Path=/");
    expect(raw).not.toMatch(/Domain=/i);
    expect(raw).not.toMatch(/Max-Age=/i);
    expect(res.headers["strict-transport-security"]).toBeDefined();

    const me = await request(app).get("/api/admin/auth/me").set("Cookie", raw.split(";")[0]);
    expect(me.status).toBe(200);
  });

  it("em producao a API le SO o __Host-admin_sid: um admin_sid enviado e ignorado (401)", async () => {
    now.advance(30_000);
    const res = await login();
    const token = res.headers["set-cookie"][0].split(";")[0].split("=")[1];

    const plain = await request(app).get("/api/admin/auth/me").set("Cookie", `admin_sid=${token}`);
    expect(plain.status).toBe(401);
    // Sem cookie de sessao antes: nada para limpar.
    expect(plain.headers["set-cookie"]).toBeUndefined();
  });

  it("aceita so o Origin do painel; o do site e o de desenvolvimento sao recusados", async () => {
    now.advance(30_000);
    for (const origin of [APP, "http://localhost:5174", "http://localhost:5173"]) {
      const res = await request(app)
        .post("/api/admin/auth/login")
        .set("Origin", origin)
        .send({ email: seeded.email, password: seeded.password, code: seeded.codeAt(now()) });
      expect(res.status, origin).toBe(403);
    }
    expect((await login()).status).toBe(200);
  });

  it("o site (APP_ORIGIN) recusa o Origin do painel", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Origin", ADMIN)
      .send({ email: "a@example.com", password: "x" });
    expect(res.status).toBe(403);
  });
});
