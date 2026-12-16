// Painel atras de um tunel https (teste no celular), com NODE_ENV diferente de "production".
// O Secure do cookie vem do esquema de ADMIN_ORIGIN, nao do modo de execucao (secao 2.3). Cada
// arquivo de teste tem o proprio registro de modulos: definir o ambiente aqui, antes dos imports
// dinamicos, nao afeta os demais arquivos.
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const TUNNEL = "https://painel-teste.example.test";
const saved = { ...process.env };

describe("painel por tunel https fora de producao", () => {
  let app;
  let seeded;
  let now;

  const login = (origin = TUNNEL) =>
    request(app)
      .post("/api/admin/auth/login")
      .set("Origin", origin)
      .send({ email: seeded.email, password: seeded.password, code: seeded.codeAt(now()) });

  beforeAll(async () => {
    Object.assign(process.env, { NODE_ENV: "test", ADMIN_ORIGIN: TUNNEL });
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

  it("com ADMIN_ORIGIN https://, o cookie sai com Secure, HttpOnly, SameSite=Strict e Path=/", async () => {
    const res = await login();

    expect(res.status).toBe(200);
    const raw = res.headers["set-cookie"][0];
    expect(raw).toContain("Secure");
    expect(raw).toContain("HttpOnly");
    expect(raw).toContain("SameSite=Strict");
    expect(raw).toContain("Path=/");
    expect(raw).not.toMatch(/Domain=/i);
    expect(raw).not.toMatch(/Max-Age=/i);
  });

  it("o prefixo __Host- e so de producao: fora dela o cookie continua admin_sid", async () => {
    now.advance(30_000);
    const res = await login();

    expect(res.headers["set-cookie"][0]).toMatch(/^admin_sid=[A-Za-z0-9_-]{43};/);
    expect(res.headers["set-cookie"][0]).not.toContain("__Host-");
    expect(res.headers["strict-transport-security"]).toBeUndefined();

    const me = await request(app)
      .get("/api/admin/auth/me")
      .set("Cookie", res.headers["set-cookie"][0].split(";")[0]);
    expect(me.status).toBe(200);
  });

  it("aceita so o Origin do tunel: o endereco local padrao do painel e recusado", async () => {
    now.advance(30_000);
    const refused = await login("http://localhost:5174");
    expect(refused.status).toBe(403);
    expect(refused.body.error.code).toBe("FORBIDDEN_ORIGIN");
    expect((await login()).status).toBe(200);
  });
});
