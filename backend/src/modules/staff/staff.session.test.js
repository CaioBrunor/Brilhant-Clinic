import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { cookieFrom, makeApp, resetDb } from "../../../test/helpers.js";
import {
  adminPost,
  loginStaff,
  makeClock,
  seedStaff,
  signInStaff,
  staffApi,
} from "../../../test/staff.js";
import { effectivePermissions } from "./staff.permissions.js";

const MINUTE = 60 * 1000;
const ME = "/api/admin/auth/me";

describe("sessao e cookie do painel", () => {
  let clock;
  let app;
  let owner;
  let cookie;

  beforeEach(async () => {
    await resetDb();
    clock = makeClock();
    app = makeApp({ now: clock });
    owner = await seedStaff({ role: "OWNER", name: "Brunna Teste" });
    cookie = await signInStaff(app, owner, clock);
  });

  describe("cookie admin_sid", () => {
    it("HttpOnly, SameSite=Strict, Path=/, sem Max-Age, Expires nem Domain, e sem Secure em http", async () => {
      const res = await loginStaff(app, owner, { now: clock });
      const raw = res.headers["set-cookie"][0];

      expect(raw).toMatch(/^admin_sid=[A-Za-z0-9_-]{43};/);
      expect(raw).toContain("HttpOnly");
      expect(raw).toContain("SameSite=Strict");
      expect(raw).toContain("Path=/");
      expect(raw).not.toMatch(/Max-Age=/i);
      expect(raw).not.toMatch(/Expires=/i);
      expect(raw).not.toMatch(/Domain=/i);
      expect(raw).not.toContain("Secure");
    });

    it("o cookie do paciente (sid) nao autentica no painel", async () => {
      const token = cookie.split("=")[1];
      expect((await staffApi(app, `sid=${token}`).get(ME)).status).toBe(401);
    });
  });

  describe("GET /auth/me", () => {
    it("401 sem cookie e com token inexistente ou malformado (limpando o cookie)", async () => {
      const none = await staffApi(app).get(ME);
      const unknown = await staffApi(app, `admin_sid=${"A".repeat(43)}`).get(ME);
      const malformed = await staffApi(app, "admin_sid=lixo").get(ME);

      expect(none.status).toBe(401);
      expect(none.body.error.code).toBe("UNAUTHENTICATED");
      expect(unknown.status).toBe(401);
      expect(malformed.status).toBe(401);
      expect(malformed.headers["set-cookie"][0]).toMatch(/^admin_sid=;/);
    });

    it("200 com a pessoa e as permissoes do perfil (so para esconder botoes)", async () => {
      const res = await staffApi(app, cookie).get(ME);

      expect(res.status).toBe(200);
      expect(res.body.data.staff).toMatchObject({ id: owner.id, role: "OWNER", status: "ACTIVE" });
      expect(res.body.data.permissions).toEqual(effectivePermissions({ role: "OWNER" }));
      expect(res.body.data.permissions).toContain("finance.view");
      expect(Object.keys(res.body.data).sort()).toEqual(["permissions", "staff"]);
    });

    it("a recepcao nao recebe permissoes de dinheiro, equipe, auditoria nem configuracoes", async () => {
      const reception = await seedStaff();
      const receptionCookie = await signInStaff(app, reception, clock);
      const { permissions } = (await staffApi(app, receptionCookie).get(ME)).body.data;

      for (const forbidden of ["finance.view", "finance.manage", "staff.manage", "audit.view", "settings.manage"]) {
        expect(permissions).not.toContain(forbidden);
      }
      expect(permissions).toContain("indicators.view");
    });

    it("informa codeLocked quando a conta esta bloqueada por erros do segundo fator", async () => {
      expect((await staffApi(app, cookie).get(ME)).body.data.staff.codeLocked).toBe(false);

      const { hashStaffCodeFailuresIdentifier } = await import("../../utils/crypto.js");
      await prisma.loginAttempt.create({
        data: {
          identifierHash: hashStaffCodeFailuresIdentifier(owner.id),
          scope: "STAFF_CODE_FAILURES",
          failures: 10,
          windowStartedAt: clock(),
          lockedUntil: new Date(clock().getTime() + 60 * MINUTE),
        },
      });
      expect((await staffApi(app, cookie).get(ME)).body.data.staff.codeLocked).toBe(true);
    });
  });

  describe("expiracao", () => {
    it("expira 30 min sem uso e apaga a sessao", async () => {
      clock.advance(31 * MINUTE);
      expect((await staffApi(app, cookie).get(ME)).status).toBe(401);
      expect(await prisma.staffSession.count()).toBe(0);
    });

    it("segue valida com 29 min sem uso e renova last_seen_at", async () => {
      clock.advance(29 * MINUTE);
      expect((await staffApi(app, cookie).get(ME)).status).toBe(200);
      expect((await prisma.staffSession.findFirstOrThrow()).lastSeenAt).toEqual(clock());
    });

    it("nao grava last_seen_at se a ultima atualizacao tem menos de 5 min", async () => {
      const before = (await prisma.staffSession.findFirstOrThrow()).lastSeenAt;
      clock.advance(2 * MINUTE);
      await staffApi(app, cookie).get(ME);
      expect((await prisma.staffSession.findFirstOrThrow()).lastSeenAt).toEqual(before);
    });

    it("expira 4 h depois do login, mesmo com uso constante", async () => {
      // Usa a sessao a cada 20 min ate 3 h 40 min: segue valida.
      for (let i = 0; i < 11; i += 1) {
        clock.advance(20 * MINUTE);
        expect((await staffApi(app, cookie).get(ME)).status).toBe(200);
      }
      clock.advance(21 * MINUTE); // 4 h 01 min depois do login (menos os 30 s do helper)
      expect((await staffApi(app, cookie).get(ME)).status).toBe(401);
      expect(await prisma.staffSession.count()).toBe(0);
    });

    it("a consulta sem renovacao (contador de pendencias) nao mantem a sessao viva", async () => {
      const { authenticate } = app.locals.staffService;
      const token = cookie.split("=")[1];

      clock.advance(10 * MINUTE);
      expect(await authenticate(token, { touch: false })).not.toBeNull();
      expect((await prisma.staffSession.findFirstOrThrow()).lastSeenAt.getTime()).toBeLessThan(
        clock().getTime() - 9 * MINUTE,
      );

      clock.advance(21 * MINUTE); // 31 min desde o ultimo uso real
      expect(await authenticate(token, { touch: false })).toBeNull();
    });

    it("cleanupExpiredStaff apaga so as sessoes e os convites vencidos", async () => {
      const expired = await seedStaff({ setup: false });
      const valid = await seedStaff({ setup: false });
      await prisma.staffSetupToken.createMany({
        data: [
          { staffUserId: expired.id, tokenHash: "a".repeat(64), expiresAt: new Date(clock().getTime() + 10 * MINUTE) },
          { staffUserId: valid.id, tokenHash: "b".repeat(64), expiresAt: new Date(clock().getTime() + 12 * 60 * MINUTE) },
        ],
      });
      clock.advance(31 * MINUTE); // vence a sessao (30 min sem uso) e o primeiro convite

      const result = await app.locals.staffService.cleanupExpiredStaff();

      expect(result).toEqual({ staffSessions: 1, setupTokens: 1 });
      expect(await prisma.staffSession.count()).toBe(0);
      expect((await prisma.staffSetupToken.findMany()).map((t) => t.staffUserId)).toEqual([valid.id]);
    });
  });

  describe("logout", () => {
    it("204, apaga a sessao, limpa o cookie com os mesmos atributos e o token passa a dar 401", async () => {
      const res = await staffApi(app, cookie).post("/api/admin/auth/logout");

      expect(res.status).toBe(204);
      const setCookie = res.headers["set-cookie"][0];
      expect(setCookie).toMatch(/^admin_sid=;/);
      expect(setCookie).toContain("Path=/");
      expect(setCookie).toContain("HttpOnly");
      expect(setCookie).toContain("SameSite=Strict");
      expect(await prisma.staffSession.count()).toBe(0);
      expect((await staffApi(app, cookie).get(ME)).status).toBe(401);
    });

    it("e idempotente e so encerra a sessao do proprio cookie", async () => {
      const otherCookie = await signInStaff(app, owner, clock);
      expect((await staffApi(app).post("/api/admin/auth/logout")).status).toBe(204);
      expect((await staffApi(app, cookie).post("/api/admin/auth/logout")).status).toBe(204);
      expect((await staffApi(app, cookie).post("/api/admin/auth/logout")).status).toBe(204);
      expect((await staffApi(app, otherCookie).get(ME)).status).toBe(200);
    });

    it("nao aceita GET (nenhuma rota GET altera estado)", async () => {
      expect((await staffApi(app, cookie).get("/api/admin/auth/logout")).status).toBe(404);
      expect(await prisma.staffSession.count()).toBe(1);
    });
  });

  describe("a pessoa e relida do banco a cada requisicao", () => {
    it("conta desativada direto no banco: a proxima requisicao da 401, mesmo com sessao valida", async () => {
      await prisma.staffUser.update({ where: { id: owner.id }, data: { disabledAt: clock() } });
      const res = await staffApi(app, cookie).get(ME);
      expect(res.status).toBe(401);
      expect(await prisma.staffSession.count()).toBe(0);
    });

    it("conta sem primeiro acesso concluido (senha ou segundo fator apagados): 401", async () => {
      await prisma.staffUser.update({
        where: { id: owner.id },
        data: { totpEnabledAt: null, totpSecretEnc: null },
      });
      expect((await staffApi(app, cookie).get(ME)).status).toBe(401);
    });

    it("perfil trocado no banco: a proxima requisicao ja usa o perfil novo", async () => {
      const reception = await seedStaff();
      const receptionCookie = await signInStaff(app, reception, clock);
      expect((await staffApi(app, receptionCookie).get(ME)).body.data.permissions).not.toContain("finance.view");

      await prisma.staffUser.update({ where: { id: reception.id }, data: { role: "OWNER", isOwner: null } });

      const after = await staffApi(app, receptionCookie).get(ME);
      expect(after.body.data.staff.role).toBe("OWNER");
      expect(after.body.data.permissions).toContain("finance.view");
    });
  });

  it("a requisicao POST sem corpo de login com Origin certo e cookie vazio da 401, nao 500", async () => {
    const res = await adminPost(app, "/api/admin/auth/password", { currentPassword: "x", newPassword: "y", code: "1" });
    expect(res.status).toBe(401);
    expect(cookieFrom(res)).toBeNull();
  });
});
