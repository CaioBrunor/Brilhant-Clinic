import bcrypt from "bcrypt";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../database/prisma.js";
import { stepOf } from "../../utils/totp.js";
import { cookieFrom, makeApp, resetDb, settle } from "../../../test/helpers.js";
import {
  GENERIC_401,
  adminPost,
  loginStaff,
  makeClock,
  seedStaff,
  staffApi,
} from "../../../test/staff.js";

const MINUTE = 60 * 1000;
const GENERIC_429 = "Muitas tentativas. Tente novamente mais tarde.";
const WRONG_CODE = "000000";

describe("POST /api/admin/auth/login", () => {
  let clock;
  let app;
  let staff;

  beforeEach(async () => {
    await resetDb();
    clock = makeClock();
    app = makeApp({ now: clock });
    staff = await seedStaff({ role: "OWNER", name: "Brunna Teste" });
  });
  afterEach(() => vi.restoreAllMocks());

  // Falha de segundo fator ou senha, esperando o que ficou para depois da resposta.
  async function failAndSettle(overrides) {
    const res = await loginStaff(app, staff, { now: clock, ...overrides });
    await settle(app);
    return res;
  }

  describe("sucesso", () => {
    it("200 com a pessoa, sem hash nem segredo, e o aviso de ultimo acesso", async () => {
      const res = await loginStaff(app, staff, { now: clock });

      expect(res.status).toBe(200);
      expect(res.body.data).toEqual({
        staff: {
          id: staff.id,
          name: "Brunna Teste",
          email: staff.email,
          role: "OWNER",
          status: "ACTIVE",
          firstAccessCompletedAt: "2031-01-01T00:00:00.000Z",
          lastLoginAt: clock().toISOString(),
          failedLoginsSinceLastLogin: 0,
          codeLocked: false,
          createdAt: staff.row.createdAt.toISOString(),
        },
        previousLoginAt: null,
        failedLoginsSinceLastLogin: 0,
        usedRecoveryCode: false,
      });
      const text = JSON.stringify(res.body);
      expect(text).not.toMatch(/passwordHash|totp|\$2[aby]\$/i);
    });

    it("define o cookie admin_sid e grava no banco so o SHA-256 do token, valido por 4 h", async () => {
      const res = await loginStaff(app, staff, { now: clock });
      const token = cookieFrom(res).split("=")[1];

      const sessions = await prisma.staffSession.findMany();
      expect(sessions).toHaveLength(1);
      expect(sessions[0].tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(sessions[0].tokenHash).not.toBe(token);
      expect(sessions[0].expiresAt.getTime() - sessions[0].createdAt.getTime()).toBe(4 * 60 * MINUTE);
    });

    it("aceita e-mail com maiusculas e espacos", async () => {
      const res = await loginStaff(app, staff, { now: clock, email: `  ${staff.email.toUpperCase()} ` });
      expect(res.status).toBe(200);
    });

    it("aceita o codigo do passo anterior ou do seguinte (+-1)", async () => {
      const previous = staff.codeAt(new Date(clock().getTime() - 30_000));
      const res = await loginStaff(app, staff, { now: clock, code: previous });
      expect(res.status).toBe(200);
    });

    it("troca o token quando ja ha cookie de sessao (contra fixacao) e apaga a sessao antiga", async () => {
      const first = await loginStaff(app, staff, { now: clock });
      clock.advance(30_000);
      const second = await loginStaff(app, staff, {
        now: clock,
        headers: { Cookie: cookieFrom(first) },
      });

      expect(cookieFrom(second)).not.toBe(cookieFrom(first));
      expect(await prisma.staffSession.count()).toBe(1);
    });

    it("a 4a sessao apaga a mais antiga (no maximo 3)", async () => {
      const cookies = [];
      for (let i = 0; i < 4; i += 1) {
        cookies.push(cookieFrom(await loginStaff(app, staff, { now: clock })));
        clock.advance(30_000);
      }
      expect(await prisma.staffSession.count()).toBe(3);
      const me = (cookie) => staffApi(app, cookie).get("/api/admin/auth/me");
      expect((await me(cookies[0])).status).toBe(401);
      expect((await me(cookies[3])).status).toBe(200);
    });

    // Secao 11.1: "a quarta apaga a mais antiga (linha da pessoa travada com FOR UPDATE)". Os logins
    // paralelos usam codigos de recuperacao diferentes (o codigo do app so serve uma vez por passo) e
    // ficam em 5, o limite de tentativas por e-mail.
    it("logins paralelos da mesma conta terminam com no maximo 3 sessoes", async () => {
      const results = await Promise.all(
        staff.recoveryCodes.slice(0, 5).map((code) => loginStaff(app, staff, { now: clock, code })),
      );

      expect(results.map((res) => res.status)).toEqual(Array(5).fill(200));
      expect(await prisma.staffSession.count({ where: { staffUserId: staff.id } })).toBe(3);
    });
  });

  describe("credenciais incorretas", () => {
    it("401 identico para senha errada, codigo errado, e-mail inexistente, conta desativada e sem primeiro acesso", async () => {
      const disabled = await seedStaff({ disabled: true });
      const pending = await seedStaff({ setup: false });
      const responses = [
        await loginStaff(app, staff, { now: clock, password: "senha-errada-123" }),
        await loginStaff(app, staff, { now: clock, code: WRONG_CODE }),
        await loginStaff(app, staff, { now: clock, email: "ninguem@example.com" }),
        await loginStaff(app, disabled, { now: clock }),
        await loginStaff(app, pending, { now: clock, code: WRONG_CODE }),
        await loginStaff(app, staff, { now: clock, code: "12345" }),
        await loginStaff(app, staff, { now: clock, code: "ABCDE-FGHJK" }),
        await loginStaff(app, staff, { now: clock, email: "nao-e-email" }),
      ];

      for (const res of responses) {
        expect(res.status).toBe(401);
        expect(res.body).toEqual(responses[0].body);
        expect(res.headers["set-cookie"]).toBeUndefined();
      }
      expect(responses[0].body.error).toMatchObject({ code: "INVALID_CREDENTIALS", message: GENERIC_401 });
      expect(await prisma.staffSession.count()).toBe(0);
    });

    it("roda bcrypt.compare tambem para e-mail inexistente, com hash ficticio do mesmo custo", async () => {
      const compareSpy = vi.spyOn(bcrypt, "compare");
      await loginStaff(app, staff, { now: clock, email: "ninguem@example.com" });

      expect(compareSpy).toHaveBeenCalledTimes(1);
      expect(compareSpy.mock.calls[0][1]).toMatch(/^\$2[aby]\$04\$/);
    });

    it("corpo com campo a mais (remember, role) ou sem codigo da 422", async () => {
      const body = { email: staff.email, password: staff.password, code: WRONG_CODE };
      for (const extra of [{ remember: true }, { role: "OWNER" }]) {
        expect((await adminPost(app, "/api/admin/auth/login", { ...body, ...extra })).status).toBe(422);
      }
      const { code: _omitted, ...withoutCode } = body;
      expect((await adminPost(app, "/api/admin/auth/login", withoutCode)).status).toBe(422);
    });

    it("trata senha acima de 72 bytes como incorreta (401 generico)", async () => {
      const res = await loginStaff(app, staff, { now: clock, password: "a".repeat(80) });
      expect(res.status).toBe(401);
    });
  });

  describe("passo TOTP (sem reuso)", () => {
    it("grava em totp_last_step o passo que casou, nao o atual", async () => {
      const previousStep = stepOf(clock()) - 1;
      const previous = staff.codeAt(new Date(clock().getTime() - 30_000));
      await loginStaff(app, staff, { now: clock, code: previous });

      expect((await prisma.staffUser.findUnique({ where: { id: staff.id } })).totpLastStep).toBe(previousStep);
    });

    it("o mesmo codigo nao serve duas vezes (nem o do passo anterior depois do atual)", async () => {
      expect((await loginStaff(app, staff, { now: clock })).status).toBe(200);
      const again = await loginStaff(app, staff, { now: clock });
      expect(again.status).toBe(401);
      expect(again.body.error.message).toBe(GENERIC_401);

      const older = await loginStaff(app, staff, {
        now: clock,
        code: staff.codeAt(new Date(clock().getTime() - 30_000)),
      });
      expect(older.status).toBe(401);
    });

    it("dois logins paralelos com o mesmo codigo: so um passa", async () => {
      const code = staff.codeAt(clock());
      const results = await Promise.all([
        loginStaff(app, staff, { now: clock, code }),
        loginStaff(app, staff, { now: clock, code }),
      ]);
      expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
      expect(await prisma.staffSession.count()).toBe(1);
    });

    it("totp_last_step NAO avanca com a senha errada, mesmo com o codigo certo", async () => {
      await failAndSettle({ password: "senha-errada-123" });
      expect((await prisma.staffUser.findUnique({ where: { id: staff.id } })).totpLastStep).toBeNull();
      // O codigo continua livre para o login de verdade.
      expect((await loginStaff(app, staff, { now: clock })).status).toBe(200);
    });
  });

  describe("codigo de recuperacao", () => {
    it("entra uma vez, informa quantos restam, e nao serve de novo", async () => {
      const [code] = staff.recoveryCodes;
      const first = await loginStaff(app, staff, { now: clock, code });
      expect(first.status).toBe(200);
      expect(first.body.data).toMatchObject({ usedRecoveryCode: true, recoveryCodesRemaining: 9 });

      const second = await loginStaff(app, staff, { now: clock, code });
      expect(second.status).toBe(401);
      expect(second.body.error.message).toBe(GENERIC_401);
    });

    it("dois logins paralelos com o mesmo codigo de recuperacao: so um passa", async () => {
      const code = staff.recoveryCodes[2];
      const results = await Promise.all([
        loginStaff(app, staff, { now: clock, code }),
        loginStaff(app, staff, { now: clock, code }),
      ]);

      expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
      expect(await prisma.staffRecoveryCode.count({ where: { usedAt: { not: null } } })).toBe(1);
      expect(await prisma.staffSession.count()).toBe(1);
    });

    it("aceita minusculas e sem hifen, e nao consome o passo do app", async () => {
      const code = staff.recoveryCodes[1].replace("-", "").toLowerCase();
      expect((await loginStaff(app, staff, { now: clock, code })).status).toBe(200);
      expect((await prisma.staffUser.findUnique({ where: { id: staff.id } })).totpLastStep).toBeNull();
    });

    it("codigo de outra conta nao serve", async () => {
      const other = await seedStaff();
      const res = await loginStaff(app, staff, { now: clock, code: other.recoveryCodes[0] });
      expect(res.status).toBe(401);
    });
  });

  describe("bloqueio por e-mail (5 falhas em 15 min)", () => {
    it("5 falhas bloqueiam; a 6a recebe 429 com Retry-After, mesmo com tudo certo", async () => {
      for (let i = 0; i < 5; i += 1) {
        expect((await failAndSettle({ password: "senha-errada-123" })).status).toBe(401);
      }
      const blocked = await loginStaff(app, staff, { now: clock });

      expect(blocked.status).toBe(429);
      expect(blocked.body.error).toMatchObject({ code: "TOO_MANY_ATTEMPTS", message: GENERIC_429 });
      expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
      expect(blocked.headers["set-cookie"]).toBeUndefined();
    });

    it("tambem bloqueia e-mail sem conta, com a mesma resposta", async () => {
      const unknown = { email: "ninguem@example.com", now: clock };
      for (let i = 0; i < 5; i += 1) await loginStaff(app, staff, unknown);
      const blocked = await loginStaff(app, staff, unknown);

      expect(blocked.status).toBe(429);
      expect(blocked.body.error.message).toBe(GENERIC_429);
    });

    it("depois de 15 min o bloqueio acaba", async () => {
      for (let i = 0; i < 5; i += 1) await failAndSettle({ password: "senha-errada-123" });
      clock.advance(16 * MINUTE);
      expect((await loginStaff(app, staff, { now: clock })).status).toBe(200);
    });

    it("o bloqueio de um e-mail nao afeta outro", async () => {
      const other = await seedStaff({ email: "outra@example.com" });
      for (let i = 0; i < 5; i += 1) await failAndSettle({ password: "senha-errada-123" });
      expect((await loginStaff(app, other, { now: clock })).status).toBe(200);
    });

    it("grava o contador com o escopo STAFF_LOGIN e chave propria (nunca o e-mail)", async () => {
      await loginStaff(app, staff, { now: clock, password: "senha-errada-123" });
      const rows = await prisma.loginAttempt.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0].scope).toBe("STAFF_LOGIN");
      expect(rows[0].identifierHash).toMatch(/^[0-9a-f]{64}$/);
    });
  });

  describe("bloqueio da conta por erros do segundo fator (10 em 24 h)", () => {
    // Cada falha avanca 16 min: o bloqueio por e-mail (5 em 15 min) nao atrapalha a contagem.
    async function wrongCodes(times) {
      for (let i = 0; i < times; i += 1) {
        const res = await failAndSettle({ code: WRONG_CODE });
        expect(res.status).toBe(401);
        clock.advance(16 * MINUTE);
      }
    }

    it("10 erros de codigo com a senha certa bloqueiam: 429 mesmo com tudo certo", async () => {
      await wrongCodes(10);
      const blocked = await loginStaff(app, staff, { now: clock });

      expect(blocked.status).toBe(429);
      expect(blocked.body.error).toMatchObject({ code: "TOO_MANY_ATTEMPTS", message: GENERIC_429 });
      expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(60 * 60);
      expect(blocked.headers["set-cookie"]).toBeUndefined();
    });

    it("9 erros nao bloqueiam", async () => {
      await wrongCodes(9);
      expect((await loginStaff(app, staff, { now: clock })).status).toBe(200);
    });

    it("erro de senha (mesmo com o codigo certo) nao conta para o bloqueio da conta", async () => {
      for (let i = 0; i < 12; i += 1) {
        await failAndSettle({ password: "senha-errada-123" });
        clock.advance(16 * MINUTE);
      }
      expect((await loginStaff(app, staff, { now: clock })).status).toBe(200);
    });

    it("nao zera no sucesso: 9 erros, um login certo e mais um erro bloqueiam", async () => {
      await wrongCodes(9);
      expect((await loginStaff(app, staff, { now: clock })).status).toBe(200);
      clock.advance(16 * MINUTE);

      expect((await failAndSettle({ code: WRONG_CODE })).status).toBe(401);
      clock.advance(16 * MINUTE);
      expect((await loginStaff(app, staff, { now: clock })).status).toBe(429);
    });

    it("o contador usa o escopo STAFF_CODE_FAILURES e o bloqueio dura 24 h", async () => {
      await wrongCodes(10);
      const row = await prisma.loginAttempt.findFirstOrThrow({ where: { scope: "STAFF_CODE_FAILURES" } });
      expect(row.failures).toBe(10);
      expect(row.lockedUntil.getTime() - row.windowStartedAt.getTime()).toBeGreaterThan(23 * 60 * MINUTE);

      clock.advance(25 * 60 * MINUTE);
      expect((await loginStaff(app, staff, { now: clock })).status).toBe(200);
    });
  });

  describe("limite por IP", () => {
    it("bloqueia o IP depois de N falhas, com 429 TOO_MANY_REQUESTS e Retry-After", async () => {
      const limited = makeApp({ now: clock, limits: { adminLogin: { limit: 2 } } });
      const attempt = () => loginStaff(limited, staff, { now: clock, email: "ninguem@example.com" });
      expect((await attempt()).status).toBe(401);
      expect((await attempt()).status).toBe(401);
      const res = await attempt();

      expect(res.status).toBe(429);
      expect(res.body.error.code).toBe("TOO_MANY_REQUESTS");
      expect(res.headers["retry-after"]).toBeDefined();
    });

    it("login aceito nao gasta a cota", async () => {
      const limited = makeApp({ now: clock, limits: { adminLogin: { limit: 1 } } });
      for (let i = 0; i < 3; i += 1) {
        expect((await loginStaff(limited, staff, { now: clock })).status).toBe(200);
        clock.advance(30_000);
      }
    });
  });

  describe("aviso de ultimo acesso e de recusas", () => {
    it("traz previousLoginAt e as recusas desde a entrada anterior, e zera depois", async () => {
      const first = await loginStaff(app, staff, { now: clock });
      const firstAt = clock().toISOString();
      expect(first.body.data.previousLoginAt).toBeNull();
      clock.advance(60_000);

      await failAndSettle({ password: "senha-errada-123" });
      await failAndSettle({ code: WRONG_CODE });
      clock.advance(60_000);

      const second = await loginStaff(app, staff, { now: clock });
      expect(second.status).toBe(200);
      expect(second.body.data.previousLoginAt).toBe(firstAt);
      expect(second.body.data.failedLoginsSinceLastLogin).toBe(2);
      clock.advance(60_000);

      const third = await loginStaff(app, staff, { now: clock });
      expect(third.body.data.failedLoginsSinceLastLogin).toBe(0);
    });

    it("so soma recusas de conta da equipe (e-mail inexistente nao grava nada)", async () => {
      await failAndSettle({ email: "ninguem@example.com" });
      expect(await prisma.auditLog.count()).toBe(0);
      expect((await prisma.staffUser.findUnique({ where: { id: staff.id } })).failedLoginsSinceLastLogin).toBe(0);
    });

    it("a recusa e gravada DEPOIS da resposta (o tempo nao revela se a conta existe)", async () => {
      let release;
      const gate = new Promise((resolve) => {
        release = resolve;
      });
      const original = prisma.staffUser.updateMany.bind(prisma.staffUser);
      const spy = vi.spyOn(prisma.staffUser, "updateMany").mockImplementation(async (args) => {
        await gate;
        return original(args);
      });

      const res = await loginStaff(app, staff, { now: clock, password: "senha-errada-123" });
      // A resposta ja saiu enquanto a gravacao ainda esta presa.
      expect(res.status).toBe(401);
      expect(spy).toHaveBeenCalled();
      expect((await prisma.staffUser.findUnique({ where: { id: staff.id } })).failedLoginsSinceLastLogin).toBe(0);

      release();
      await settle(app);
      expect((await prisma.staffUser.findUnique({ where: { id: staff.id } })).failedLoginsSinceLastLogin).toBe(1);
    });
  });
});
