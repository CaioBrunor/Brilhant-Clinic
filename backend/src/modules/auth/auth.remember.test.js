import { createHash } from "node:crypto";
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
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const ago = (ms) => new Date(Date.now() - ms);
const sha256 = (value) => createHash("sha256").update(value).digest("hex");

describe("login com 'lembre de mim' (remember)", () => {
  const app = makeApp();

  beforeEach(async () => {
    await resetDb();
    await registerUser(app);
  });

  describe("cookie", () => {
    it("sem remember (padrao): cookie de sessao, sem Max-Age nem Expires", async () => {
      for (const body of [{}, { remember: false }]) {
        const raw = (await loginUser(app, body)).headers["set-cookie"][0];

        expect(raw).toMatch(/^sid=[A-Za-z0-9_-]{43};/);
        expect(raw).not.toMatch(/Max-Age=/i);
        expect(raw).not.toMatch(/Expires=/i);
        expect(raw).toContain("HttpOnly");
        expect(raw).toContain("SameSite=Lax");
        expect(raw).toContain("Path=/");
        expect(raw).not.toMatch(/Domain=/i);
        expect(raw).not.toContain("Secure");
      }
    });

    it("com remember: Max-Age de 30 dias e os mesmos atributos de hoje", async () => {
      const res = await loginUser(app, { remember: true });
      const raw = res.headers["set-cookie"][0];

      expect(res.status).toBe(200);
      expect(raw).toMatch(/^sid=[A-Za-z0-9_-]{43};/);
      expect(raw).toContain(`Max-Age=${30 * 24 * 60 * 60}`);
      expect(raw).toContain("HttpOnly");
      expect(raw).toContain("SameSite=Lax");
      expect(raw).toContain("Path=/");
      expect(raw).not.toMatch(/Domain=/i);
      expect(raw).not.toContain("Secure");
    });

    it("a resposta do login e a mesma com e sem remember", async () => {
      const plain = await loginUser(app);
      const remembered = await loginUser(app, { remember: true });

      expect(remembered.status).toBe(200);
      expect(remembered.body).toEqual(plain.body);
      expect(Object.keys(remembered.body.data)).toEqual(["user"]);
    });
  });

  describe("validacao", () => {
    it.each([["true"], [1], [null], ["sim"]])("rejeita remember que nao e booleano (%j)", async (value) => {
      const res = await loginUser(app, { remember: value });
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
      expect(res.body.error.details.map((d) => d.field)).toEqual(["remember"]);
      expect(await prisma.session.count()).toBe(0);
    });

    it("continua rejeitando campos extras", async () => {
      expect((await loginUser(app, { remember: true, role: "ADMIN" })).status).toBe(422);
    });
  });

  describe("sessao no banco", () => {
    it("remember=false: expira em 5 h e fica marcada como nao lembrada", async () => {
      await loginUser(app);
      const session = await prisma.session.findFirst();

      expect(session.remember).toBe(false);
      expect(session.expiresAt.getTime() - session.createdAt.getTime()).toBe(5 * HOUR);
    });

    it("remember=true: expira em 30 dias e fica marcada como lembrada", async () => {
      const res = await loginUser(app, { remember: true });
      const session = await prisma.session.findUnique({ where: { tokenHash: sha256(tokenFrom(res)) } });

      expect(session.remember).toBe(true);
      expect(session.expiresAt.getTime() - session.createdAt.getTime()).toBe(30 * DAY);
    });
  });

  describe("expiracao", () => {
    it("sessao lembrada sobrevive a mais de 1 h sem uso e renova last_seen_at", async () => {
      const cookie = cookieFrom(await loginUser(app, { remember: true }));
      await prisma.session.updateMany({ data: { lastSeenAt: ago(3 * HOUR) } });

      expect((await get(app, "/api/auth/me", { Cookie: cookie })).status).toBe(200);

      const { lastSeenAt } = await prisma.session.findFirst();
      expect(Date.now() - lastSeenAt.getTime()).toBeLessThan(MINUTE);
    });

    it("sessao lembrada sobrevive a 29 dias sem uso", async () => {
      const cookie = cookieFrom(await loginUser(app, { remember: true }));
      await prisma.session.updateMany({
        data: {
          createdAt: ago(29 * DAY),
          lastSeenAt: ago(29 * DAY),
          expiresAt: new Date(Date.now() + 1 * DAY),
        },
      });

      expect((await get(app, "/api/auth/me", { Cookie: cookie })).status).toBe(200);
    });

    it("sessao lembrada expira em 30 dias (absoluto), mesmo com uso recente", async () => {
      const cookie = cookieFrom(await loginUser(app, { remember: true }));
      await prisma.session.updateMany({ data: { expiresAt: ago(1000), lastSeenAt: new Date() } });

      expect((await get(app, "/api/auth/me", { Cookie: cookie })).status).toBe(401);
      expect(await prisma.session.count()).toBe(0);
    });

    it("sessao sem remember continua expirando com 1 h de inatividade", async () => {
      const cookie = cookieFrom(await loginUser(app));
      await prisma.session.updateMany({ data: { lastSeenAt: ago(61 * MINUTE) } });

      expect((await get(app, "/api/auth/me", { Cookie: cookie })).status).toBe(401);
      expect(await prisma.session.count()).toBe(0);
    });

    it("o logout encerra a sessao lembrada", async () => {
      const cookie = cookieFrom(await loginUser(app, { remember: true }));

      expect((await post(app, "/api/auth/logout", undefined, { Cookie: cookie })).status).toBe(204);
      expect(await prisma.session.count()).toBe(0);
      expect((await get(app, "/api/auth/me", { Cookie: cookie })).status).toBe(401);
    });
  });

  describe("limpeza e limite de sessoes", () => {
    async function seedSessions(user) {
      const base = { userId: user.id, createdAt: new Date(), expiresAt: new Date(Date.now() + 10 * DAY) };
      await prisma.session.deleteMany();
      await prisma.session.createMany({
        data: [
          { ...base, tokenHash: "a".repeat(64), lastSeenAt: ago(3 * HOUR), remember: true },
          { ...base, tokenHash: "b".repeat(64), lastSeenAt: ago(3 * HOUR), remember: false },
          { ...base, tokenHash: "c".repeat(64), lastSeenAt: ago(MINUTE), remember: false },
          { ...base, tokenHash: "d".repeat(64), lastSeenAt: ago(MINUTE), remember: true, expiresAt: ago(MINUTE) },
        ],
      });
    }

    it("a rotina de limpeza so aplica o corte por inatividade as sessoes sem remember", async () => {
      await seedSessions(await prisma.user.findFirst());

      const result = await cleanupExpired();

      // Apagadas: a ociosa sem remember (b) e a lembrada ja vencida (d).
      expect(result.sessions).toBe(2);
      const left = await prisma.session.findMany({ orderBy: { tokenHash: "asc" } });
      expect(left.map((s) => s.tokenHash)).toEqual(["a".repeat(64), "c".repeat(64)]);
    });

    it("o login poda so as sessoes ociosas sem remember e as vencidas", async () => {
      await seedSessions(await prisma.user.findFirst());

      expect((await loginUser(app)).status).toBe(200);

      const hashes = (await prisma.session.findMany()).map((s) => s.tokenHash);
      expect(hashes).toContain("a".repeat(64)); // lembrada e ociosa: continua
      expect(hashes).toContain("c".repeat(64)); // ativa
      expect(hashes).not.toContain("b".repeat(64)); // ociosa sem remember
      expect(hashes).not.toContain("d".repeat(64)); // vencida
      expect(hashes).toHaveLength(3);
    });

    it("o limite de 5 sessoes por usuario vale tambem para sessoes lembradas", async () => {
      const base = Date.now() - 60 * 1000;
      const logins = [];
      for (let i = 0; i < 6; i += 1) {
        const res = await loginUser(app, { remember: i % 2 === 0 });
        await prisma.session.update({
          where: { tokenHash: sha256(tokenFrom(res)) },
          data: { createdAt: new Date(base + i * 1000) },
        });
        logins.push(res);
      }

      expect(await prisma.session.count()).toBe(5);
      expect((await get(app, "/api/auth/me", { Cookie: cookieFrom(logins[0]) })).status).toBe(401);
      expect((await get(app, "/api/auth/me", { Cookie: cookieFrom(logins[5]) })).status).toBe(200);
    });
  });
});
