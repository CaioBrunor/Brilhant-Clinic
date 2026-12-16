// Modo producao de ponta a ponta. Cada arquivo de teste tem seu proprio registro de modulos,
// entao definir o ambiente aqui, antes dos imports dinamicos, nao afeta os demais arquivos.
import { randomBytes } from "node:crypto";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ORIGIN = "https://clinica.example";
const saved = { ...process.env };

describe("modo producao", () => {
  let app;
  let resetDb;

  beforeAll(async () => {
    Object.assign(process.env, {
      NODE_ENV: "production",
      BCRYPT_COST: "12",
      APP_ORIGIN: ORIGIN,
      ADMIN_ORIGIN: "https://painel.clinica.example",
      TRUST_PROXY_HOPS: "0",
      // Em producao a API recusa a chave de anamnese dos testes: uma chave sorteada so deste arquivo.
      ANAMNESIS_KEY: randomBytes(32).toString("base64url"),
    });
    // Limpeza completa, na ordem das chaves estrangeiras (um arquivo anterior pode ter deixado
    // consultas, bloqueios, contas da equipe...). Importado depois de definir o ambiente.
    ({ resetDb } = await import("../test/helpers.js"));
    const { createApp } = await import("./app.js");
    const { silentLogger } = await import("./utils/logger.js");
    app = createApp({ logger: silentLogger, limits: { api: { limit: 1000 }, login: { limit: 1000 }, register: { limit: 1000 } } });
  });

  afterAll(async () => {
    await resetDb();
    process.env = saved;
  });

  it("cookie __Host-sid com Secure e HSTS, e a sessao funciona com esse nome", async () => {
    const body = {
      name: "Maria Souza",
      email: "maria@example.com",
      phone: "83988081231",
      password: "uma-senha-longa-123",
    };
    await resetDb();

    const register = await request(app).post("/api/auth/register").set("Origin", ORIGIN).send(body);
    expect(register.status).toBe(202);

    const login = await request(app)
      .post("/api/auth/login")
      .set("Origin", ORIGIN)
      .send({ email: body.email, password: body.password });
    expect(login.status).toBe(200);

    const raw = login.headers["set-cookie"][0];
    expect(raw).toMatch(/^__Host-sid=[A-Za-z0-9_-]{43};/);
    expect(raw).toContain("Secure");
    expect(raw).toContain("HttpOnly");
    expect(raw).toContain("SameSite=Lax");
    expect(raw).toContain("Path=/");
    expect(raw).not.toMatch(/Domain=/i);

    expect(login.headers["strict-transport-security"]).toBe("max-age=15552000");

    const me = await request(app).get("/api/auth/me").set("Cookie", raw.split(";")[0]);
    expect(me.status).toBe(200);

    // O Origin de desenvolvimento deixa de ser aceito.
    const wrongOrigin = await request(app)
      .post("/api/auth/login")
      .set("Origin", "http://localhost:5173")
      .send({ email: body.email, password: body.password });
    expect(wrongOrigin.status).toBe(403);
  }, 20000);
});
