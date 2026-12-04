import bcrypt from "bcrypt";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { makeApp, resetDb } from "../../../test/helpers.js";
import { STAFF_PASSWORD, loginStaff, makeClock, seedStaff, signInStaff, staffApi } from "../../../test/staff.js";

const MINUTE = 60 * 1000;
const NEW_PASSWORD = "outra-senha-da-equipe-9";

describe("conta da equipe: trocar senha, novos codigos e encerrar outras sessoes", () => {
  let clock;
  let app;
  let staff;
  let cookie;

  beforeEach(async () => {
    await resetDb();
    clock = makeClock();
    app = makeApp({ now: clock });
    staff = await seedStaff({ name: "Carla Recepcao" });
    cookie = await signInStaff(app, staff, clock);
  });

  const code = () => staff.codeAt(clock());
  const api = () => staffApi(app, cookie);

  describe("POST /auth/password", () => {
    const body = (overrides = {}) => ({
      currentPassword: STAFF_PASSWORD,
      newPassword: NEW_PASSWORD,
      code: code(),
      ...overrides,
    });

    it("204: troca o hash, apaga as OUTRAS sessoes e mantem a atual", async () => {
      const otherCookie = await signInStaff(app, staff, clock);
      const res = await api().post("/api/admin/auth/password", body());

      expect(res.status).toBe(204);
      const row = await prisma.staffUser.findUniqueOrThrow({ where: { id: staff.id } });
      expect(await bcrypt.compare(NEW_PASSWORD, row.passwordHash)).toBe(true);
      expect((await api().get("/api/admin/auth/me")).status).toBe(200);
      expect((await staffApi(app, otherCookie).get("/api/admin/auth/me")).status).toBe(401);
      expect(await prisma.staffSession.count()).toBe(1);
    });

    it("a senha nova passa a valer no login; a antiga, nao", async () => {
      await api().post("/api/admin/auth/password", body());
      clock.advance(30_000);

      expect((await loginStaff(app, staff, { now: clock, password: STAFF_PASSWORD })).status).toBe(401);
      clock.advance(30_000);
      expect((await loginStaff(app, staff, { now: clock, password: NEW_PASSWORD })).status).toBe(200);
    });

    it("grava a auditoria, sem a senha", async () => {
      await api().post("/api/admin/auth/password", body());
      const row = await prisma.auditLog.findFirstOrThrow({ where: { action: "staff.password_changed" } });
      expect(row).toMatchObject({ actorStaffId: staff.id, entityId: staff.id, details: null, ip: null });
    });

    it("401 REAUTH_FAILED com a senha atual errada ou o codigo errado, sem alterar nada", async () => {
      const wrongPassword = await api().post("/api/admin/auth/password", body({ currentPassword: "senha-errada-123" }));
      const wrongCode = await api().post("/api/admin/auth/password", body({ code: "000000" }));

      for (const res of [wrongPassword, wrongCode]) {
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe("REAUTH_FAILED");
        expect(res.body).toEqual(wrongPassword.body);
      }
      const row = await prisma.staffUser.findUniqueOrThrow({ where: { id: staff.id } });
      expect(await bcrypt.compare(STAFF_PASSWORD, row.passwordHash)).toBe(true);
    });

    it("o codigo do app usado no login nao serve de novo (aguarde o proximo)", async () => {
      clock.advance(-30_000); // volta ao passo do login
      const res = await api().post("/api/admin/auth/password", body());
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("REAUTH_FAILED");
    });

    it("o mesmo codigo nao serve duas vezes (segunda troca no mesmo passo)", async () => {
      expect((await api().post("/api/admin/auth/password", body())).status).toBe(204);
      const again = await api().post(
        "/api/admin/auth/password",
        body({ currentPassword: NEW_PASSWORD, newPassword: "mais-uma-senha-longa-3" }),
      );
      expect(again.status).toBe(401);
    });

    it("codigo de recuperacao nunca reautentica: 401", async () => {
      const res = await api().post("/api/admin/auth/password", body({ code: staff.recoveryCodes[0] }));
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe("REAUTH_FAILED");
      expect(await prisma.staffRecoveryCode.count({ where: { usedAt: { not: null } } })).toBe(0);
    });

    it("senha nova fora das regras ou igual ao nome/e-mail: 422", async () => {
      for (const newPassword of ["curta", "a".repeat(73), "carla recepcao", staff.email]) {
        const res = await api().post("/api/admin/auth/password", body({ newPassword }));
        expect(res.status, newPassword).toBe(422);
      }
    });

    it("campo a mais (role) da 422", async () => {
      expect((await api().post("/api/admin/auth/password", body({ role: "OWNER" }))).status).toBe(422);
    });

    it("5 falhas bloqueiam as acoes que pedem codigo por 15 min, mesmo com tudo certo", async () => {
      for (let i = 0; i < 5; i += 1) {
        expect((await api().post("/api/admin/auth/password", body({ code: "000000" }))).status).toBe(401);
      }
      const blocked = await api().post("/api/admin/auth/password", body());
      expect(blocked.status).toBe(429);
      expect(blocked.body.error.code).toBe("TOO_MANY_ATTEMPTS");
      expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);

      clock.advance(16 * MINUTE);
      cookie = await signInStaff(app, staff, clock);
      expect((await staffApi(app, cookie).post("/api/admin/auth/password", body())).status).toBe(204);
    });

    it("o contador de reautenticacao tem escopo STAFF_REAUTH", async () => {
      await api().post("/api/admin/auth/password", body({ code: "000000" }));
      expect((await prisma.loginAttempt.findFirstOrThrow()).scope).toBe("STAFF_REAUTH");
    });

    it("exige sessao: sem cookie, 401", async () => {
      expect((await staffApi(app).post("/api/admin/auth/password", body())).status).toBe(401);
    });
  });

  describe("POST /auth/recovery-codes", () => {
    it("200 com 10 codigos novos; os antigos deixam de valer; no banco, so hashes", async () => {
      const res = await api().post("/api/admin/auth/recovery-codes", { code: code() });

      expect(res.status).toBe(200);
      const fresh = res.body.data.recoveryCodes;
      expect(fresh).toHaveLength(10);
      expect(fresh.some((c) => staff.recoveryCodes.includes(c))).toBe(false);
      expect(await prisma.staffRecoveryCode.count()).toBe(10);
      expect(JSON.stringify(await prisma.staffRecoveryCode.findMany())).not.toContain(fresh[0].replace("-", ""));

      clock.advance(30_000);
      const old = await loginStaff(app, staff, { now: clock, code: staff.recoveryCodes[0] });
      expect(old.status).toBe(401);
      const novo = await loginStaff(app, staff, { now: clock, code: fresh[0] });
      expect(novo.status).toBe(200);
      expect(novo.body.data.recoveryCodesRemaining).toBe(9);
    });

    it("codigo errado ou de recuperacao: 401 e nada muda", async () => {
      for (const wrong of ["000000", staff.recoveryCodes[0]]) {
        const res = await api().post("/api/admin/auth/recovery-codes", { code: wrong });
        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe("REAUTH_FAILED");
      }
      expect(
        await prisma.staffRecoveryCode.count({ where: { codeHash: { in: (await prisma.staffRecoveryCode.findMany()).map((r) => r.codeHash) } } }),
      ).toBe(10);
      // Os codigos antigos continuam valendo.
      clock.advance(30_000);
      expect((await loginStaff(app, staff, { now: clock, code: staff.recoveryCodes[0] })).status).toBe(200);
    });

    it("grava a auditoria", async () => {
      await api().post("/api/admin/auth/recovery-codes", { code: code() });
      expect(await prisma.auditLog.count({ where: { action: "staff.recovery_codes_regenerated" } })).toBe(1);
    });

    it("campo a mais da 422", async () => {
      expect((await api().post("/api/admin/auth/recovery-codes", { code: code(), count: 100 })).status).toBe(422);
    });
  });

  describe("POST /auth/sessions/revoke-others", () => {
    it("204: encerra as outras sessoes e mantem a atual, gravando quantas", async () => {
      const second = await signInStaff(app, staff, clock);
      const third = await signInStaff(app, staff, clock);

      const res = await api().post("/api/admin/auth/sessions/revoke-others", { code: code() });

      expect(res.status).toBe(204);
      expect((await api().get("/api/admin/auth/me")).status).toBe(200);
      expect((await staffApi(app, second).get("/api/admin/auth/me")).status).toBe(401);
      expect((await staffApi(app, third).get("/api/admin/auth/me")).status).toBe(401);
      const row = await prisma.auditLog.findFirstOrThrow({ where: { action: "staff.sessions_revoked" } });
      expect(row.details).toBe('{"count":2}');
    });

    it("401 com codigo errado, sem encerrar nada", async () => {
      const second = await signInStaff(app, staff, clock);
      const res = await api().post("/api/admin/auth/sessions/revoke-others", { code: "000000" });
      expect(res.status).toBe(401);
      expect((await staffApi(app, second).get("/api/admin/auth/me")).status).toBe(200);
    });
  });

  it("so mexe na conta da propria sessao (o id nunca vem do corpo)", async () => {
    const other = await seedStaff({ email: "outra@example.com" });
    const otherCookie = await signInStaff(app, other, clock);
    const res = await api().post("/api/admin/auth/sessions/revoke-others", { code: code(), staffId: other.id });

    expect(res.status).toBe(422);
    expect((await staffApi(app, otherCookie).get("/api/admin/auth/me")).status).toBe(200);
  });
});
