import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import {
  cookieFrom,
  get,
  loginUser,
  makeApp,
  post,
  registerUser,
  resetDb,
  tokenFrom,
} from "../../../test/helpers.js";
import { cleanupExpired } from "./auth.service.js";

const MINUTE = 60 * 1000;
const ago = (ms) => new Date(Date.now() - ms);

describe("sessao: /me e /logout", () => {
  const app = makeApp();
  let cookie;

  beforeEach(async () => {
    await resetDb();
    await registerUser(app);
    cookie = cookieFrom(await loginUser(app));
  });

  describe("GET /api/auth/me", () => {
    it("401 sem cookie", async () => {
      const res = await get(app, "/api/auth/me");
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("UNAUTHENTICATED");
    });

    it("200 com o usuario (so id, nome, e-mail e telefone)", async () => {
      const res = await get(app, "/api/auth/me", { Cookie: cookie });
      expect(res.status).toBe(200);
      expect(Object.keys(res.body.data.user).sort()).toEqual(["email", "id", "name", "phone"]);
      expect(res.body.data.user.email).toBe("maria@example.com");
    });

    it("401 para token inexistente ou malformado, e limpa o cookie", async () => {
      const unknown = await get(app, "/api/auth/me", { Cookie: `sid=${"A".repeat(43)}` });
      const malformed = await get(app, "/api/auth/me", { Cookie: "sid=lixo" });

      expect(unknown.status).toBe(401);
      expect(malformed.status).toBe(401);
      expect(malformed.headers["set-cookie"][0]).toMatch(/^sid=;/);
    });

    it("expira apos 5 h absolutas, mesmo com uso recente", async () => {
      await prisma.session.updateMany({ data: { expiresAt: ago(1000), lastSeenAt: new Date() } });
      expect((await get(app, "/api/auth/me", { Cookie: cookie })).status).toBe(401);
      expect(await prisma.session.count()).toBe(0);
    });

    it("expira apos 1 h de inatividade", async () => {
      await prisma.session.updateMany({ data: { lastSeenAt: ago(61 * MINUTE) } });
      expect((await get(app, "/api/auth/me", { Cookie: cookie })).status).toBe(401);
      expect(await prisma.session.count()).toBe(0);
    });

    it("segue valida com 59 min de inatividade e renova last_seen_at", async () => {
      await prisma.session.updateMany({ data: { lastSeenAt: ago(59 * MINUTE) } });
      expect((await get(app, "/api/auth/me", { Cookie: cookie })).status).toBe(200);

      const { lastSeenAt } = await prisma.session.findFirst();
      expect(Date.now() - lastSeenAt.getTime()).toBeLessThan(MINUTE);
    });

    it("nao grava last_seen_at se a ultima atualizacao tem menos de 5 min", async () => {
      const recent = ago(2 * MINUTE);
      await prisma.session.updateMany({ data: { lastSeenAt: recent } });
      await get(app, "/api/auth/me", { Cookie: cookie });

      const { lastSeenAt } = await prisma.session.findFirst();
      expect(lastSeenAt.getTime()).toBe(recent.getTime());
    });
  });

  describe("POST /api/auth/logout", () => {
    it("204, apaga a sessao, limpa o cookie e o token antigo passa a dar 401", async () => {
      const res = await post(app, "/api/auth/logout", undefined, { Cookie: cookie });

      expect(res.status).toBe(204);
      expect(res.text).toBe("");
      const setCookie = res.headers["set-cookie"][0];
      expect(setCookie).toMatch(/^sid=;/);
      expect(setCookie).toContain("Path=/");
      expect(setCookie).toContain("HttpOnly");
      expect(setCookie).toContain("SameSite=Lax");
      expect(setCookie).toMatch(/Expires=Thu, 01 Jan 1970/);
      expect(await prisma.session.count()).toBe(0);
      expect((await get(app, "/api/auth/me", { Cookie: cookie })).status).toBe(401);
    });

    it("e idempotente: sem cookie, com token desconhecido e repetido", async () => {
      expect((await post(app, "/api/auth/logout")).status).toBe(204);
      expect((await post(app, "/api/auth/logout", undefined, { Cookie: `sid=${"B".repeat(43)}` })).status).toBe(204);
      expect((await post(app, "/api/auth/logout", undefined, { Cookie: cookie })).status).toBe(204);
      expect((await post(app, "/api/auth/logout", undefined, { Cookie: cookie })).status).toBe(204);
    });

    it("so encerra a sessao do proprio cookie (outras do usuario continuam)", async () => {
      const other = cookieFrom(await loginUser(app));
      await post(app, "/api/auth/logout", undefined, { Cookie: cookie });

      expect(await prisma.session.count()).toBe(1);
      expect((await get(app, "/api/auth/me", { Cookie: other })).status).toBe(200);
    });

    it("nao aceita GET (nenhuma rota GET altera estado)", async () => {
      const res = await get(app, "/api/auth/logout", { Cookie: cookie });
      expect(res.status).toBe(404);
      expect(await prisma.session.count()).toBe(1);
    });
  });

  describe("limpeza (cleanupExpired)", () => {
    it("apaga sessoes vencidas e contadores antigos, preservando os atuais", async () => {
      const user = await prisma.user.findFirst();
      const base = { userId: user.id, createdAt: new Date(), lastSeenAt: new Date() };
      await prisma.session.deleteMany();
      await prisma.session.createMany({
        data: [
          { ...base, tokenHash: "a".repeat(64), expiresAt: ago(MINUTE) }, // vencida (absoluta)
          { ...base, tokenHash: "b".repeat(64), expiresAt: new Date(Date.now() + 60 * MINUTE), lastSeenAt: ago(2 * 60 * MINUTE) }, // ociosa
          { ...base, tokenHash: "c".repeat(64), expiresAt: new Date(Date.now() + 60 * MINUTE) }, // valida
        ],
      });
      await prisma.loginAttempt.createMany({
        data: [
          { identifierHash: "1".repeat(64), failures: 3, windowStartedAt: ago(5 * 60 * MINUTE), updatedAt: ago(5 * 60 * MINUTE) },
          { identifierHash: "2".repeat(64), failures: 2, windowStartedAt: new Date(), updatedAt: new Date() },
        ],
      });

      const result = await cleanupExpired();

      expect(result).toEqual({ sessions: 2, loginAttempts: 1, resetCodes: 0 });
      const left = await prisma.session.findMany();
      expect(left.map((s) => s.tokenHash)).toEqual(["c".repeat(64)]);
      const attempts = await prisma.loginAttempt.findMany();
      expect(attempts.map((a) => a.identifierHash)).toEqual(["2".repeat(64)]);
    });

    it("e idempotente quando nao ha nada a apagar", async () => {
      expect(await cleanupExpired()).toEqual({ sessions: 0, loginAttempts: 0, resetCodes: 0 });
    });
  });

  it("o cookie reenviado e o mesmo token entregue no login", async () => {
    const res = await loginUser(app);
    expect(cookieFrom(res)).toBe(`sid=${tokenFrom(res)}`);
  });
});
