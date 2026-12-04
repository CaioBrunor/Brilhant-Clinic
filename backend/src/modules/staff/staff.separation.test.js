import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { ORIGIN, cookieFrom, loginUser, makeApp, registerUser, resetDb } from "../../../test/helpers.js";
import { ADMIN_ORIGIN, makeClock, seedStaff, signInStaff, staffApi } from "../../../test/staff.js";

// Rotas do painel que alteram estado (POST/PUT/PATCH/DELETE), com e sem corpo. Cada fatia nova
// do painel acrescenta as suas aqui: o teste "qualquer caminho sob /api/admin" abaixo cobre o
// resto por construcao, porque a checagem de Origin vem antes do roteador.
const STATE_CHANGING_ROUTES = [
  ["post", "/api/admin/auth/login", { email: "a@example.com", password: "x", code: "000000" }],
  ["post", "/api/admin/auth/logout", undefined],
  ["post", "/api/admin/auth/password", { currentPassword: "x", newPassword: "y", code: "000000" }],
  ["post", "/api/admin/auth/recovery-codes", { code: "000000" }],
  ["post", "/api/admin/auth/sessions/revoke-others", { code: "000000" }],
  ["post", "/api/admin/setup/start", { token: "x" }],
  ["post", "/api/admin/setup/complete", { token: "x", password: "y", code: "000000" }],
  ["put", "/api/admin/auth/photo", undefined],
  ["delete", "/api/admin/auth/photo", undefined],
];

describe("separacao entre o site e o painel", () => {
  let clock;
  let app;
  let owner;
  let cookie;

  beforeEach(async () => {
    await resetDb();
    clock = makeClock();
    app = makeApp({ now: clock });
    owner = await seedStaff({ role: "OWNER" });
    cookie = await signInStaff(app, owner, clock);
  });

  function send([method, path, body], headers) {
    const req = request(app)[method](path).set(headers);
    return body === undefined ? req : req.send(body);
  }

  describe("CSRF: Origin estrito em toda rota do painel que altera estado", () => {
    const attacks = {
      "Origin do site": { Origin: ORIGIN },
      "Origin de outro site": { Origin: "https://evil.example" },
      "sem Origin": {},
      "sem Origin com Sec-Fetch-Site same-origin": { "Sec-Fetch-Site": "same-origin" },
      "sem Origin com Sec-Fetch-Site none": { "Sec-Fetch-Site": "none" },
      "Origin: null": { Origin: "null" },
      "Origin certo com Sec-Fetch-Site cross-site": { Origin: ADMIN_ORIGIN, "Sec-Fetch-Site": "cross-site" },
      "Origin certo com Sec-Fetch-Site same-site": { Origin: ADMIN_ORIGIN, "Sec-Fetch-Site": "same-site" },
    };

    for (const [label, headers] of Object.entries(attacks)) {
      it(`403 em todas as rotas (com e sem corpo), com cookie valido: ${label}`, async () => {
        for (const route of STATE_CHANGING_ROUTES) {
          const res = await send(route, { Cookie: cookie, ...headers });
          expect(res.status, `${route[1]} (${label})`).toBe(403);
          expect(res.body.error.code).toBe("FORBIDDEN_ORIGIN");
        }
        // Nada aconteceu: a sessao continua e nada foi gravado.
        expect(await prisma.staffSession.count()).toBe(1);
      });
    }

    it("qualquer caminho e metodo que altera estado sob /api/admin e barrado antes do roteador", async () => {
      for (const method of ["post", "put", "patch", "delete"]) {
        for (const path of ["/api/admin/appointments/x/confirm", "/api/admin/finance/entries", "/api/admin/nao-existe"]) {
          const res = await request(app)[method](path).set("Origin", ORIGIN).set("Cookie", cookie);
          expect(res.status, `${method} ${path}`).toBe(403);
        }
      }
    });

    it("aceita o Origin do painel, com ou sem Sec-Fetch-Site same-origin", async () => {
      const route = STATE_CHANGING_ROUTES[1];
      expect((await send(route, { Origin: ADMIN_ORIGIN, Cookie: cookie })).status).toBe(204);
      expect(
        (await send(route, { Origin: ADMIN_ORIGIN, "Sec-Fetch-Site": "same-origin", Cookie: cookie })).status,
      ).toBe(204);
    });

    it("o site tambem recusa o Origin do painel (escrita no site com Origin do painel)", async () => {
      await registerUser(app);
      const bodies = [
        ["/api/auth/login", { email: "maria@example.com", password: "uma-senha-longa-123" }],
        ["/api/auth/register", { name: "Maria", email: "x@example.com", phone: "83988081231", password: "uma-senha-longa-123" }],
        ["/api/auth/logout", undefined],
        ["/api/appointments", {}],
      ];
      for (const [path, body] of bodies) {
        const req = request(app).post(path).set("Origin", ADMIN_ORIGIN);
        const res = await (body === undefined ? req : req.send(body));
        expect(res.status, path).toBe(403);
        expect(res.body.error.code).toBe("FORBIDDEN_ORIGIN");
      }
    });
  });

  describe("cookies separados", () => {
    it("o cookie da equipe nao autentica no site, e o do paciente nao autentica no painel", async () => {
      await registerUser(app);
      const patientCookie = cookieFrom(await loginUser(app));

      const siteWithStaffCookie = await request(app).get("/api/auth/me").set("Cookie", cookie);
      expect(siteWithStaffCookie.status).toBe(401);

      const panelWithPatientCookie = await staffApi(app, patientCookie).get("/api/admin/auth/me");
      expect(panelWithPatientCookie.status).toBe(401);
    });

    it("as duas sessoes convivem sem se atrapalhar", async () => {
      await registerUser(app);
      const patientCookie = cookieFrom(await loginUser(app));
      const both = `${cookie}; ${patientCookie}`;

      expect((await staffApi(app, both).get("/api/admin/auth/me")).status).toBe(200);
      expect((await request(app).get("/api/auth/me").set("Cookie", both)).status).toBe(200);
    });
  });

  describe("roteamento: o site nao alcanca o painel por variacao do caminho", () => {
    it.each(["/api/Admin/auth/me", "/API/ADMIN/auth/me", "/api/ADMIN/auth/me", "/api/%61dmin/auth/me", "/api/admin%2Fauth/me", "/api/admin/Auth/me"])(
      "GET %s da 404 sem executar o codigo do painel (mesmo com sessao valida)",
      async (path) => {
        const res = await request(app).get(path).set("Cookie", cookie);
        expect(res.status).toBe(404);
        expect(res.body.error.code).toBe("NOT_FOUND");
        expect(res.body.data).toBeUndefined();
      },
    );

    it("uma rota inexistente em /api/admin da 404 JSON proprio e nunca cai nas rotas do paciente", async () => {
      // Rotas do site (paciente) que NAO existem no painel: nunca podem cair nelas.
      for (const path of ["/api/admin/nao-existe", "/api/admin/availability", "/api/admin/availability/days", "/api/admin/auth/register", "/api/admin/slots"]) {
        const res = await request(app).get(path).set("Cookie", cookie);
        expect(res.status, path).toBe(404);
        expect(res.body.error.code).toBe("NOT_FOUND");
      }
      const post = await request(app)
        .post("/api/admin/auth/register")
        .set("Origin", ADMIN_ORIGIN)
        .send({ name: "X", email: "x@example.com", phone: "83988081231", password: "uma-senha-longa-123" });
      expect(post.status).toBe(404);
      expect(await prisma.user.count()).toBe(0);
    });

    it("as rotas do site continuam funcionando", async () => {
      expect((await request(app).get("/api/health")).status).toBe(200);
    });
  });

  describe("cabecalhos e corpo", () => {
    it("respostas do painel sao no-store e sem CORS", async () => {
      const res = await request(app).get("/api/admin/auth/me").set("Cookie", cookie).set("Origin", ADMIN_ORIGIN);
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(res.headers["access-control-allow-origin"]).toBeUndefined();

      const preflight = await request(app)
        .options("/api/admin/auth/login")
        .set("Origin", ADMIN_ORIGIN)
        .set("Access-Control-Request-Method", "POST");
      expect(preflight.headers["access-control-allow-origin"]).toBeUndefined();
    });

    it("corpo so como application/json (415) e ate 10 kB (413)", async () => {
      const plain = await request(app)
        .post("/api/admin/auth/login")
        .set("Origin", ADMIN_ORIGIN)
        .set("Content-Type", "text/plain")
        .send("email=a&password=b");
      expect(plain.status).toBe(415);

      const big = await request(app)
        .post("/api/admin/auth/login")
        .set("Origin", ADMIN_ORIGIN)
        .send({ email: "a@example.com", password: "x".repeat(11 * 1024), code: "000000" });
      expect(big.status).toBe(413);
    });
  });

  it("nenhuma rota GET altera o banco (a renovacao de last_seen_at da sessao e a unica escrita permitida)", async () => {
    const snapshot = async () =>
      JSON.stringify([
        await prisma.staffUser.findMany({ orderBy: { id: "asc" } }),
        await prisma.auditLog.findMany(),
        await prisma.staffRecoveryCode.findMany({ orderBy: { id: "asc" } }),
        await prisma.loginAttempt.findMany(),
        await prisma.staffSetupToken.findMany(),
        await prisma.appointment.count(),
        (await prisma.staffSession.findMany({ select: { id: true, tokenHash: true, expiresAt: true } })),
      ]);
    const before = await snapshot();

    for (const path of ["/api/admin/auth/me", "/api/admin/auth/logout", "/api/admin/nao-existe"]) {
      await staffApi(app, cookie).get(path);
    }

    expect(await snapshot()).toBe(before);
  });
});
