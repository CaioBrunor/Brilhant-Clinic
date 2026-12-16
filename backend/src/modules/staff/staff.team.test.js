import { beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { prisma } from "../../database/prisma.js";
import { hashSessionToken, hashStaffCodeFailuresIdentifier } from "../../utils/crypto.js";
import { base32Decode, stepOf, totpCode } from "../../utils/totp.js";
import { setupAgenda } from "../../../test/agenda.js";
import { ADMIN_ORIGIN, adminPost, loginStaff, seedStaff, staffApi } from "../../../test/staff.js";

const STAFF = "/api/admin/staff";
const HOUR = 60 * 60 * 1000;
const NEW_PASSWORD = "senha-nova-da-recepcao-1";

describe("equipe (/api/admin/staff)", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAgenda();
  });

  // Cada chamada usa um passo TOTP novo da proprietaria (a reautenticacao nao aceita o codigo do
  // passo ja usado, nem o do login).
  const code = (staff = ctx.staff.owner) => {
    ctx.clock.advance(30_000);
    return staff.codeAt(ctx.clock());
  };
  // O codigo so e gerado (e o relogio so avanca) quando o teste nao informa o seu.
  const invite = (body = {}, who = ctx.asOwner) =>
    who.post(STAFF, {
      name: "Nova Pessoa",
      email: "nova@example.com",
      ...("reauthCode" in body ? {} : { reauthCode: code() }),
      ...body,
    });
  const row = (id) => prisma.staffUser.findUniqueOrThrow({ where: { id } });

  describe("GET /staff", () => {
    it("lista a equipe, a proprietaria primeiro, com estado, primeiro acesso, ultimo acesso e recusas", async () => {
      await adminPost(ctx.app, "/api/admin/auth/login", { email: ctx.staff.reception.email, password: "errada-123456", code: "000000" });
      await ctx.app.locals.background.idle();
      const pending = await seedStaff({ name: "Pendente Silva", email: "pendente@example.com", setup: false });
      const disabled = await seedStaff({ name: "Zeta Desativada", email: "zeta@example.com", disabled: true });

      const res = await ctx.asOwner.get(STAFF);

      expect(res.status).toBe(200);
      const list = res.body.data.staff;
      expect(list[0]).toMatchObject({ id: ctx.staff.owner.id, role: "OWNER", status: "ACTIVE" });
      expect(new Set(list.map((s) => s.id))).toEqual(
        new Set([ctx.staff.owner.id, ctx.staff.reception.id, ctx.staff.otherReception.id, pending.id, disabled.id]),
      );
      const byId = Object.fromEntries(list.map((s) => [s.id, s]));
      expect(byId[ctx.staff.reception.id]).toMatchObject({
        name: "Carla Recepcao",
        email: "recepcao@example.com",
        role: "RECEPTION",
        status: "ACTIVE",
        firstAccessCompletedAt: "2031-01-01T00:00:00.000Z",
        failedLoginsSinceLastLogin: 1,
        codeLocked: false,
      });
      expect(byId[ctx.staff.reception.id].lastLoginAt).toBeTruthy();
      expect(byId[pending.id]).toMatchObject({ status: "PENDING_SETUP", firstAccessCompletedAt: null, lastLoginAt: null });
      expect(byId[disabled.id].status).toBe("DISABLED");
      expect(Object.keys(byId[pending.id]).sort()).toEqual(
        ["codeLocked", "createdAt", "email", "failedLoginsSinceLastLogin", "firstAccessCompletedAt", "id", "lastLoginAt", "name", "permissions", "photoVersion", "role", "status"].sort(),
      );
    });

    it("mostra quem esta BLOQUEADO por codigos errados (e some quando o bloqueio vence)", async () => {
      await prisma.loginAttempt.create({
        data: {
          identifierHash: hashStaffCodeFailuresIdentifier(ctx.staff.reception.id),
          scope: "STAFF_CODE_FAILURES",
          failures: 10,
          windowStartedAt: ctx.clock(),
          lockedUntil: new Date(ctx.clock().getTime() + 5 * HOUR),
        },
      });
      const find = async () => (await ctx.asOwner.get(STAFF)).body.data.staff.find((s) => s.id === ctx.staff.reception.id);
      expect((await find()).codeLocked).toBe(true);

      await prisma.loginAttempt.updateMany({ data: { lockedUntil: new Date(ctx.clock().getTime() - 1000) } });
      expect((await find()).codeLocked).toBe(false);
    });

    it("nunca traz hash de senha, segredo do segundo fator nem codigos", async () => {
      const res = await ctx.asOwner.get(STAFF);
      expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|totp|\$2[aby]\$|secret|recovery/i);
    });

    it("401 sem sessao; 403 para a recepcao", async () => {
      expect((await ctx.anonymous.get(STAFF)).status).toBe(401);
      const res = await ctx.asReception.get(STAFF);
      expect(res.status).toBe(403);
      expect(res.body).toEqual({ error: { code: "FORBIDDEN", message: "Sem permissão para esta ação." } });
    });
  });

  describe("POST /staff (convidar a recepcao)", () => {
    it("201: conta RECEPTION sem senha nem segundo fator, link de primeiro acesso valido por 12 h, mostrado uma vez", async () => {
      const res = await invite();

      expect(res.status).toBe(201);
      const { staff, setupUrl, expiresAt } = res.body.data;
      expect(staff).toMatchObject({
        name: "Nova Pessoa",
        email: "nova@example.com",
        role: "RECEPTION",
        status: "PENDING_SETUP",
        firstAccessCompletedAt: null,
        lastLoginAt: null,
        codeLocked: false,
      });
      const token = setupUrl.split("#convite=")[1];
      expect(setupUrl).toBe(`${ADMIN_ORIGIN}/primeiro-acesso#convite=${token}`);
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      expect(new Date(expiresAt).getTime() - ctx.clock().getTime()).toBeGreaterThan(11.9 * HOUR);
      expect(new Date(expiresAt).getTime() - ctx.clock().getTime()).toBeLessThanOrEqual(12 * HOUR);

      const saved = await row(staff.id);
      expect(saved).toMatchObject({ role: "RECEPTION", isOwner: null, passwordHash: null, totpSecretEnc: null });
      const stored = await prisma.staffSetupToken.findUniqueOrThrow({ where: { staffUserId: staff.id } });
      expect(stored.tokenHash).toBe(hashSessionToken(token));
      expect(stored.createdByStaffId).toBe(ctx.staff.owner.id);
      expect(JSON.stringify(stored)).not.toContain(token);
    });

    it("o setupUrl usa SO ADMIN_ORIGIN, mesmo com Host e X-Forwarded-Host forjados", async () => {
      const res = await request(ctx.app)
        .post(STAFF)
        .set("Origin", ADMIN_ORIGIN)
        .set("Cookie", ctx.cookies.owner)
        .set("Host", "evil.example")
        .set("X-Forwarded-Host", "evil.example")
        .set("X-Forwarded-Proto", "https")
        .send({ name: "Forjada", email: "forjada@example.com", reauthCode: code() });

      expect(res.status).toBe(201);
      expect(res.body.data.setupUrl.startsWith(`${ADMIN_ORIGIN}/primeiro-acesso#convite=`)).toBe(true);
      expect(res.body.data.setupUrl).not.toMatch(/evil/);
    });

    it("de ponta a ponta: a pessoa convidada conclui o primeiro acesso e entra no painel como RECEPCAO", async () => {
      const res = await invite();
      const token = res.body.data.setupUrl.split("#convite=")[1];

      const start = await adminPost(ctx.app, "/api/admin/setup/start", { token });
      expect(start.status).toBe(200);
      const secret = base32Decode(start.body.data.totp.secret);
      ctx.clock.advance(30_000);
      const done = await adminPost(ctx.app, "/api/admin/setup/complete", {
        token,
        password: NEW_PASSWORD,
        code: totpCode(secret, stepOf(ctx.clock())),
      });
      expect(done.status).toBe(200);

      ctx.clock.advance(30_000);
      const login = await adminPost(ctx.app, "/api/admin/auth/login", {
        email: "nova@example.com",
        password: NEW_PASSWORD,
        code: totpCode(secret, stepOf(ctx.clock())),
      });
      expect(login.status).toBe(200);
      expect(login.body.data.staff.role).toBe("RECEPTION");

      const list = (await ctx.asOwner.get(STAFF)).body.data.staff.find((s) => s.email === "nova@example.com");
      expect(list.status).toBe("ACTIVE");
      expect(list.firstAccessCompletedAt).toBeTruthy();
    });

    it("grava a auditoria do convite, sem nome nem e-mail", async () => {
      const res = await invite();
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "staff.invited" } });
      expect(audit).toMatchObject({ actorStaffId: ctx.staff.owner.id, entityId: res.body.data.staff.id, entityType: "staff_user", details: null, ip: null });
      expect(JSON.stringify(audit)).not.toMatch(/Nova Pessoa|nova@example/);
    });

    it("o perfil nunca vem do corpo: role, isOwner, status e campo desconhecido dao 422", async () => {
      for (const extra of [{ role: "OWNER" }, { isOwner: true }, { status: "ACTIVE" }, { password: "x".repeat(12) }, { createdByStaffId: ctx.staff.owner.id }]) {
        const res = await invite(extra);
        expect(res.status, JSON.stringify(extra)).toBe(422);
      }
      expect(await prisma.staffUser.count({ where: { role: "OWNER" } })).toBe(1);
    });

    it("422: nome vazio ou longo, e-mail invalido, falta de reauthCode", async () => {
      for (const change of [{ name: "  " }, { name: "a".repeat(101) }, { email: "nao-e-email" }, { reauthCode: undefined }]) {
        expect((await invite(change)).status, JSON.stringify(change)).toBe(422);
      }
      expect(await prisma.staffUser.count()).toBe(3);
    });

    it("409 EMAIL_IN_USE (sem diferenciar maiusculas), e o codigo NAO e gasto: da para repetir com outro e-mail", async () => {
      const first = invite({ email: "dup@example.com" });
      expect((await first).status).toBe(201);

      const sameCode = code();
      const clash = await invite({ email: "DUP@example.com", reauthCode: sameCode });
      expect(clash.status).toBe(409);
      expect(clash.body.error.code).toBe("EMAIL_IN_USE");

      const retry = await invite({ email: "outro@example.com", reauthCode: sameCode });
      expect(retry.status).toBe(201);
    });

    it("o e-mail de um paciente do site nao impede (contas independentes)", async () => {
      expect((await invite({ email: "paciente@example.com" })).status).toBe(201);
    });

    it("convite ao mesmo tempo para o mesmo e-mail: so uma conta e criada", async () => {
      const results = await Promise.all([
        ctx.asOwner.post(STAFF, { name: "A", email: "paralelo@example.com", reauthCode: code() }),
        ctx.asOwner.post(STAFF, { name: "B", email: "paralelo@example.com", reauthCode: code() }),
      ]);
      const statuses = results.map((r) => r.status).sort();
      expect(statuses[0]).toBe(201);
      // A outra recebe 409 (e-mail ja usado) ou 401 (o passo do codigo mais novo ja foi gasto antes).
      expect([401, 409]).toContain(statuses[1]);
      expect(await prisma.staffUser.count({ where: { email: "paralelo@example.com" } })).toBe(1);
    });
  });

  describe("reautenticacao (reauthCode)", () => {
    it("codigo errado: 401 REAUTH_FAILED e nada e criado", async () => {
      const res = await invite({ reauthCode: "000000" });
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("REAUTH_FAILED");
      expect(await prisma.staffUser.count()).toBe(3);
    });

    it("codigo de RECUPERACAO nunca reautentica: 401, e o codigo nao e consumido", async () => {
      const res = await invite({ reauthCode: ctx.staff.owner.recoveryCodes[0] });
      expect(res.status).toBe(401);
      expect(await prisma.staffRecoveryCode.count({ where: { usedAt: { not: null } } })).toBe(0);
    });

    it("o mesmo codigo do app nao serve duas vezes", async () => {
      const once = code();
      expect((await invite({ email: "um@example.com", reauthCode: once })).status).toBe(201);
      const again = await invite({ email: "dois@example.com", reauthCode: once });
      expect(again.status).toBe(401);
    });

    it("5 falhas bloqueiam as acoes que pedem codigo por 15 min, mesmo com o codigo certo (429)", async () => {
      for (let i = 0; i < 5; i += 1) expect((await invite({ reauthCode: "000000" })).status).toBe(401);
      const blocked = await invite({ email: "bloqueada@example.com" });
      expect(blocked.status).toBe(429);
      expect(blocked.body.error.code).toBe("TOO_MANY_ATTEMPTS");
      expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
    });
  });

  describe("POST /staff/:id/reset-access", () => {
    it("apaga senha, segundo fator, codigos e sessoes, e devolve um link novo (conta ativa -> aguardando primeiro acesso)", async () => {
      const res = await ctx.asOwner.post(`${STAFF}/${ctx.staff.reception.id}/reset-access`, { reauthCode: code() });

      expect(res.status).toBe(200);
      expect(res.body.data.staff).toMatchObject({ id: ctx.staff.reception.id, status: "PENDING_SETUP", firstAccessCompletedAt: null });
      expect(res.body.data.setupUrl.startsWith(`${ADMIN_ORIGIN}/primeiro-acesso#convite=`)).toBe(true);
      expect(res.body.data).toHaveProperty("expiresAt");

      expect(await row(ctx.staff.reception.id)).toMatchObject({ passwordHash: null, totpSecretEnc: null, totpEnabledAt: null, totpLastStep: null });
      expect(await prisma.staffRecoveryCode.count({ where: { staffUserId: ctx.staff.reception.id } })).toBe(0);
      expect((await ctx.asReception.get("/api/admin/auth/me")).status).toBe(401);
      // O acesso antigo morreu e as outras pessoas nao foram afetadas.
      expect((await loginStaff(ctx.app, ctx.staff.reception, { now: ctx.clock })).status).toBe(401);
      expect((await ctx.asOtherReception.get("/api/admin/auth/me")).status).toBe(200);
    });

    it("tambem REATIVA a conta desativada e DESBLOQUEIA o teto de codigos errados", async () => {
      await prisma.staffUser.update({ where: { id: ctx.staff.reception.id }, data: { disabledAt: ctx.clock() } });
      await prisma.loginAttempt.create({
        data: {
          identifierHash: hashStaffCodeFailuresIdentifier(ctx.staff.reception.id),
          scope: "STAFF_CODE_FAILURES",
          failures: 10,
          windowStartedAt: ctx.clock(),
          lockedUntil: new Date(ctx.clock().getTime() + 20 * HOUR),
        },
      });

      const res = await ctx.asOwner.post(`${STAFF}/${ctx.staff.reception.id}/reset-access`, { reauthCode: code() });

      expect(res.status).toBe(200);
      expect(res.body.data.staff).toMatchObject({ status: "PENDING_SETUP", codeLocked: false });
      expect((await row(ctx.staff.reception.id)).disabledAt).toBeNull();
      expect(await prisma.loginAttempt.count({ where: { scope: "STAFF_CODE_FAILURES" } })).toBe(0);
    });

    it("grava a auditoria (via PANEL) com a proprietaria como autora e o IP", async () => {
      await ctx.asOwner.post(`${STAFF}/${ctx.staff.reception.id}/reset-access`, { reauthCode: code() });
      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "staff.access_reset" } });
      expect(audit).toMatchObject({ actorStaffId: ctx.staff.owner.id, entityId: ctx.staff.reception.id });
      expect(JSON.parse(audit.details)).toEqual({ via: "PANEL" });
      expect(audit.ip).toBeTruthy();
    });

    it("403 na propria conta e na proprietaria; 404 se nao existe; 422 com id malformado; nada e alterado", async () => {
      const before = await row(ctx.staff.owner.id);
      const own = await ctx.asOwner.post(`${STAFF}/${ctx.staff.owner.id}/reset-access`, { reauthCode: code() });
      expect(own.status).toBe(403);
      expect((await ctx.asOwner.post(`${STAFF}/00000000-0000-4000-8000-000000000000/reset-access`, { reauthCode: code() })).status).toBe(404);
      expect((await ctx.asOwner.post(`${STAFF}/nao-e-uuid/reset-access`, { reauthCode: code() })).status).toBe(422);
      expect((await row(ctx.staff.owner.id)).passwordHash).toBe(before.passwordHash);
    });

    it("codigo errado: 401 e a conta fica como estava", async () => {
      const res = await ctx.asOwner.post(`${STAFF}/${ctx.staff.reception.id}/reset-access`, { reauthCode: "000000" });
      expect(res.status).toBe(401);
      expect((await row(ctx.staff.reception.id)).passwordHash).not.toBeNull();
      expect((await ctx.asReception.get("/api/admin/auth/me")).status).toBe(200);
    });

    it("campo a mais da 422", async () => {
      const res = await ctx.asOwner.post(`${STAFF}/${ctx.staff.reception.id}/reset-access`, { reauthCode: code(), role: "OWNER" });
      expect(res.status).toBe(422);
    });
  });

  describe("POST /staff/:id/disable", () => {
    it("desativa: encerra as sessoes na hora, a conta fica e nao entra mais", async () => {
      const res = await ctx.asOwner.post(`${STAFF}/${ctx.staff.reception.id}/disable`, { reauthCode: code() });

      expect(res.status).toBe(200);
      expect(res.body.data.staff).toMatchObject({ id: ctx.staff.reception.id, status: "DISABLED" });
      expect(await prisma.staffSession.count({ where: { staffUserId: ctx.staff.reception.id } })).toBe(0);
      expect((await ctx.asReception.get("/api/admin/auth/me")).status).toBe(401);
      expect((await loginStaff(ctx.app, ctx.staff.reception, { now: ctx.clock })).status).toBe(401);
      expect(await prisma.staffUser.count({ where: { id: ctx.staff.reception.id } })).toBe(1);
      expect((await ctx.asOtherReception.get("/api/admin/auth/me")).status).toBe(200);
    });

    it("grava a auditoria; repetir e idempotente (200, sem nova linha)", async () => {
      await ctx.asOwner.post(`${STAFF}/${ctx.staff.reception.id}/disable`, { reauthCode: code() });
      const again = await ctx.asOwner.post(`${STAFF}/${ctx.staff.reception.id}/disable`, { reauthCode: code() });

      expect(again.status).toBe(200);
      const rows = await prisma.auditLog.findMany({ where: { action: "staff.disabled" } });
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ actorStaffId: ctx.staff.owner.id, entityId: ctx.staff.reception.id, details: null });
    });

    it("o convite pendente de uma conta desativada deixa de valer", async () => {
      const created = await invite();
      const token = created.body.data.setupUrl.split("#convite=")[1];
      await ctx.asOwner.post(`${STAFF}/${created.body.data.staff.id}/disable`, { reauthCode: code() });
      expect((await adminPost(ctx.app, "/api/admin/setup/start", { token })).status).toBe(400);
    });

    it("403 na propria conta e na proprietaria; 404; 401 com codigo errado; sessoes intactas", async () => {
      expect((await ctx.asOwner.post(`${STAFF}/${ctx.staff.owner.id}/disable`, { reauthCode: code() })).status).toBe(403);
      expect((await ctx.asOwner.post(`${STAFF}/00000000-0000-4000-8000-000000000000/disable`, { reauthCode: code() })).status).toBe(404);
      expect((await ctx.asOwner.post(`${STAFF}/${ctx.staff.reception.id}/disable`, { reauthCode: "000000" })).status).toBe(401);
      expect((await ctx.asReception.get("/api/admin/auth/me")).status).toBe(200);
      expect((await ctx.asOwner.get("/api/admin/auth/me")).status).toBe(200);
    });
  });

  describe("permissoes", () => {
    it("a recepcao recebe 403 (antes de validar) em todas as rotas de equipe; anonimo recebe 401", async () => {
      const calls = [
        (who) => who.get(STAFF),
        (who) => who.post(STAFF, { lixo: 1 }),
        (who) => who.post(`${STAFF}/nao-e-uuid/reset-access`, { lixo: 1 }),
        (who) => who.post(`${STAFF}/${ctx.staff.otherReception.id}/disable`, { reauthCode: "000000" }),
      ];
      for (const call of calls) {
        const asReception = await call(ctx.asReception);
        expect(asReception.status).toBe(403);
        expect(asReception.body).toEqual({ error: { code: "FORBIDDEN", message: "Sem permissão para esta ação." } });
        expect((await call(ctx.anonymous)).status).toBe(401);
      }
      expect((await ctx.asOtherReception.get("/api/admin/auth/me")).status).toBe(200);
    });

    it("nao ha rota para criar proprietaria, trocar perfil nem excluir conta", async () => {
      for (const [method, path] of [
        ["patch", `${STAFF}/${ctx.staff.reception.id}`],
        ["put", `${STAFF}/${ctx.staff.reception.id}`],
        ["delete", `${STAFF}/${ctx.staff.reception.id}`],
        ["post", `${STAFF}/${ctx.staff.reception.id}/promote`],
        ["post", `${STAFF}/owner`],
      ]) {
        const res = await staffApi(ctx.app, ctx.cookies.owner)[method]?.(path, {});
        expect([404, 405], `${method} ${path}`).toContain(res.status);
      }
      expect(await prisma.staffUser.count({ where: { role: "OWNER" } })).toBe(1);
    });
  });
});
