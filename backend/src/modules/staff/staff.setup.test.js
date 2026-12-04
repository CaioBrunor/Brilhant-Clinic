import bcrypt from "bcrypt";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { hashSessionToken, hashStaffCodeFailuresIdentifier } from "../../utils/crypto.js";
import { base32Decode, stepOf, totpCode } from "../../utils/totp.js";
import { makeApp, resetDb, settle } from "../../../test/helpers.js";
import { GENERIC_401, adminPost, loginStaff, makeClock, seedStaff, signInStaff, staffApi } from "../../../test/staff.js";
import { buildSetupUrl, createOwnerAccount, resetStaffAccess } from "./staff.provisioning.js";

const HOUR = 60 * 60 * 1000;
const NEW_PASSWORD = "nova-senha-da-equipe-1";

const tokenOf = (setupUrl) => setupUrl.split("#convite=")[1];

describe("convite e primeiro acesso", () => {
  let clock;
  let app;

  beforeEach(async () => {
    await resetDb();
    clock = makeClock();
    app = makeApp({ now: clock });
  });

  async function newOwnerInvite() {
    return createOwnerAccount({ name: "Brunna Teste", email: "brunna@example.com" }, { now: clock() });
  }

  const start = (token) => adminPost(app, "/api/admin/setup/start", { token });
  const complete = (body) => adminPost(app, "/api/admin/setup/complete", body);

  // Faz o start e devolve o segredo ja decodificado para gerar o codigo do app.
  async function startAndSecret(token) {
    const res = await start(token);
    expect(res.status).toBe(200);
    return { res, secret: base32Decode(res.body.data.totp.secret) };
  }

  describe("criar a proprietaria (createOwnerAccount)", () => {
    it("cria a conta sem senha e sem segundo fator, com o convite de 12 h guardado so como SHA-256", async () => {
      const { staff, token, setupUrl, expiresAt } = await newOwnerInvite();

      const row = await prisma.staffUser.findUniqueOrThrow({ where: { id: staff.id } });
      expect(row).toMatchObject({ role: "OWNER", isOwner: true, passwordHash: null, totpSecretEnc: null, totpEnabledAt: null });
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);

      const invite = await prisma.staffSetupToken.findUniqueOrThrow({ where: { staffUserId: staff.id } });
      expect(invite.tokenHash).toBe(hashSessionToken(token));
      expect(invite.tokenHash).not.toContain(token);
      expect(invite.expiresAt.getTime() - clock().getTime()).toBe(12 * HOUR);
      expect(expiresAt).toEqual(invite.expiresAt);
      expect(invite.createdByStaffId).toBeNull();
      expect(setupUrl).toBe(`http://localhost:5174/primeiro-acesso#convite=${token}`);
    });

    it("o link usa so ADMIN_ORIGIN e leva o token no fragmento (#), que o navegador nao envia", async () => {
      const url = buildSetupUrl("T".repeat(43));
      expect(url.startsWith("http://localhost:5174/")).toBe(true);
      expect(new URL(url).search).toBe("");
      expect(new URL(url).hash).toBe(`#convite=${"T".repeat(43)}`);
    });

    it("grava a auditoria da criacao, sem dado pessoal", async () => {
      const { staff } = await newOwnerInvite();
      const rows = await prisma.auditLog.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({ action: "staff.owner_created", entityId: staff.id, actorStaffId: null, ip: null });
      expect(rows[0].details).toBe('{"via":"SCRIPT"}');
    });

    it("recusa uma segunda proprietaria e e-mail repetido", async () => {
      await newOwnerInvite();
      await expect(
        createOwnerAccount({ name: "Outra", email: "outra@example.com" }, { now: clock() }),
      ).rejects.toMatchObject({ code: "OWNER_EXISTS" });
      await expect(
        createOwnerAccount({ name: "Outra", email: "brunna@example.com" }, { now: clock() }),
      ).rejects.toMatchObject({ code: "OWNER_EXISTS" });
      expect(await prisma.staffUser.count()).toBe(1);
    });

    it("o indice unico do banco recusa a segunda proprietaria mesmo por insercao direta", async () => {
      await newOwnerInvite();
      await expect(
        prisma.staffUser.create({ data: { name: "Intrusa", email: "intrusa@example.com", role: "OWNER", isOwner: true } }),
      ).rejects.toMatchObject({ code: "P2002" });
      // Varias contas da recepcao (is_owner nulo) convivem.
      await prisma.staffUser.create({ data: { name: "A", email: "a@example.com", role: "RECEPTION" } });
      await prisma.staffUser.create({ data: { name: "B", email: "b@example.com", role: "RECEPTION" } });
    });

    it("recusa e-mail e nome invalidos (422), sem criar nada", async () => {
      await expect(createOwnerAccount({ name: "Brunna", email: "nao-e-email" })).rejects.toMatchObject({ status: 422 });
      await expect(createOwnerAccount({ name: "  ", email: "a@example.com" })).rejects.toMatchObject({ status: 422 });
      await expect(createOwnerAccount({ name: "B", email: "a@example.com", role: "OWNER" })).rejects.toMatchObject({ status: 422 });
      expect(await prisma.staffUser.count()).toBe(0);
    });
  });

  describe("POST /setup/start", () => {
    it("devolve nome, e-mail, a chave em base32 e o endereco otpauth, e guarda o segredo so cifrado", async () => {
      const { token } = await newOwnerInvite();
      const res = await start(token);

      expect(res.status).toBe(200);
      const { staff, totp } = res.body.data;
      expect(staff).toEqual({ name: "Brunna Teste", email: "brunna@example.com" });
      expect(totp.secret).toMatch(/^[A-Z2-7]{32}$/);
      expect(totp.otpauthUri.startsWith("otpauth://totp/")).toBe(true);
      expect(totp.otpauthUri).toContain(`secret=${totp.secret}`);
      expect(totp.otpauthUri).toContain("issuer=Painel%20Brilhant%20Clinic");

      const invite = await prisma.staffSetupToken.findFirstOrThrow();
      expect(invite.pendingTotpSecretEnc).toMatch(/^v1\./);
      expect(invite.pendingTotpSecretEnc).not.toContain(totp.secret);
      // Ainda nao e o segundo fator da conta.
      expect((await prisma.staffUser.findFirstOrThrow()).totpSecretEnc).toBeNull();
    });

    it("chamar de novo gera outro segredo", async () => {
      const { token } = await newOwnerInvite();
      const first = await start(token);
      const second = await start(token);
      expect(second.body.data.totp.secret).not.toBe(first.body.data.totp.secret);
    });

    it("convite errado, malformado, vencido ou ja usado da o MESMO 400", async () => {
      const { token } = await newOwnerInvite();
      const { secret } = await startAndSecret(token);
      await complete({ token, password: NEW_PASSWORD, code: totpCode(secret, stepOf(clock())) });

      const reception = await seedStaff({ setup: false });
      const expired = await resetStaffAccess({ email: reception.email }, { now: clock() });
      clock.advance(13 * HOUR);

      const responses = [
        await start("A".repeat(43)),
        await start("lixo"),
        await start(token), // ja usado
        await start(tokenOf(expired.setupUrl)), // vencido
      ];
      for (const res of responses) {
        expect(res.status).toBe(400);
        expect(res.body).toEqual(responses[0].body);
      }
      expect(responses[0].body.error.code).toBe("INVALID_SETUP_TOKEN");
    });

    it("conta desativada: o convite nao vale", async () => {
      const { token, staff } = await newOwnerInvite();
      await prisma.staffUser.update({ where: { id: staff.id }, data: { disabledAt: clock() } });
      expect((await start(token)).status).toBe(400);
    });

    it("campo a mais da 422", async () => {
      expect((await adminPost(app, "/api/admin/setup/start", { token: "x", role: "OWNER" })).status).toBe(422);
    });
  });

  describe("POST /setup/complete", () => {
    it("com o codigo certo: grava a senha (bcrypt), ativa o TOTP, apaga o convite e devolve 10 codigos, sem cookie", async () => {
      const { token, staff } = await newOwnerInvite();
      const { secret } = await startAndSecret(token);
      const step = stepOf(clock());
      const res = await complete({ token, password: NEW_PASSWORD, code: totpCode(secret, step) });

      expect(res.status).toBe(200);
      expect(res.headers["set-cookie"]).toBeUndefined();
      expect(res.body.data.recoveryCodes).toHaveLength(10);
      for (const code of res.body.data.recoveryCodes) expect(code).toMatch(/^[A-HJ-NP-Z2-9]{5}-[A-HJ-NP-Z2-9]{5}$/);

      const row = await prisma.staffUser.findUniqueOrThrow({ where: { id: staff.id } });
      expect(await bcrypt.compare(NEW_PASSWORD, row.passwordHash)).toBe(true);
      expect(row.totpEnabledAt).toEqual(clock());
      expect(row.totpLastStep).toBe(step);
      expect(row.totpSecretEnc).toMatch(/^v1\./);
      expect(await prisma.staffSetupToken.count()).toBe(0);
      expect(await prisma.staffRecoveryCode.count({ where: { staffUserId: staff.id } })).toBe(10);
      expect(await prisma.staffSession.count()).toBe(0);
    });

    it("no banco nao aparece o segredo em base32, a senha, nem os codigos de recuperacao em claro", async () => {
      const { token } = await newOwnerInvite();
      const { res, secret } = await startAndSecret(token);
      const done = await complete({ token, password: NEW_PASSWORD, code: totpCode(secret, stepOf(clock())) });

      const dump = JSON.stringify([
        await prisma.staffUser.findMany(),
        await prisma.staffSetupToken.findMany(),
        await prisma.staffRecoveryCode.findMany(),
        await prisma.auditLog.findMany(),
      ]);
      expect(dump).not.toContain(res.body.data.totp.secret);
      expect(dump).not.toContain(secret.toString("base64url"));
      expect(dump).not.toContain(NEW_PASSWORD);
      expect(dump).not.toContain(token);
      for (const code of done.body.data.recoveryCodes) {
        expect(dump).not.toContain(code);
        expect(dump).not.toContain(code.replace("-", ""));
      }
    });

    it("o mesmo codigo no login logo em seguida da 401; no passo seguinte, entra", async () => {
      const { token, staff } = await newOwnerInvite();
      const { secret } = await startAndSecret(token);
      const code = totpCode(secret, stepOf(clock()));
      await complete({ token, password: NEW_PASSWORD, code });

      const login = (overrides) =>
        adminPost(app, "/api/admin/auth/login", { email: "brunna@example.com", password: NEW_PASSWORD, code, ...overrides });
      const reused = await login();
      expect(reused.status).toBe(401);
      expect(reused.body.error.message).toBe(GENERIC_401);

      clock.advance(30_000);
      const next = await login({ code: totpCode(secret, stepOf(clock())) });
      expect(next.status).toBe(200);
      expect(next.body.data.staff.id).toBe(staff.id);
    });

    it("codigo errado: 400 INVALID_TOTP_CODE, nada e ativado e o convite continua valendo", async () => {
      const { token } = await newOwnerInvite();
      const { secret } = await startAndSecret(token);
      const wrong = await complete({ token, password: NEW_PASSWORD, code: "000000" });

      expect(wrong.status).toBe(400);
      expect(wrong.body.error.code).toBe("INVALID_TOTP_CODE");
      expect((await prisma.staffUser.findFirstOrThrow()).totpEnabledAt).toBeNull();
      expect(await prisma.staffSetupToken.count()).toBe(1);

      const retry = await complete({ token, password: NEW_PASSWORD, code: totpCode(secret, stepOf(clock())) });
      expect(retry.status).toBe(200);
    });

    it("sem ter chamado /setup/start nao ha segredo: 400 INVALID_TOTP_CODE", async () => {
      const { token } = await newOwnerInvite();
      const res = await complete({ token, password: NEW_PASSWORD, code: "123456" });
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("INVALID_TOTP_CODE");
    });

    it("convite usado, vencido ou errado: 400 INVALID_SETUP_TOKEN", async () => {
      const { token } = await newOwnerInvite();
      const { secret } = await startAndSecret(token);
      const code = totpCode(secret, stepOf(clock()));
      expect((await complete({ token, password: NEW_PASSWORD, code })).status).toBe(200);

      for (const bad of [token, "A".repeat(43), "lixo"]) {
        const res = await complete({ token: bad, password: NEW_PASSWORD, code });
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe("INVALID_SETUP_TOKEN");
      }

      const reception = await seedStaff({ setup: false });
      const invite = await resetStaffAccess({ email: reception.email }, { now: clock() });
      const receptionToken = tokenOf(invite.setupUrl);
      const { secret: receptionSecret } = await startAndSecret(receptionToken);
      clock.advance(12 * HOUR + 1000);
      const expired = await complete({
        token: receptionToken,
        password: NEW_PASSWORD,
        code: totpCode(receptionSecret, stepOf(clock())),
      });
      expect(expired.status).toBe(400);
      expect(expired.body.error.code).toBe("INVALID_SETUP_TOKEN");
    });

    it("senha fora das regras do cadastro ou igual ao nome/e-mail: 422, sem gastar o convite", async () => {
      const { token } = await newOwnerInvite();
      const { secret } = await startAndSecret(token);
      const code = totpCode(secret, stepOf(clock()));

      for (const password of ["curta", "a".repeat(73), "brunna@example.com", "Brunna Teste", "com\u0000nulo-1234"]) {
        const res = await complete({ token, password, code });
        expect(res.status, password).toBe(422);
      }
      expect(await prisma.staffSetupToken.count()).toBe(1);
      expect((await complete({ token, password: NEW_PASSWORD, code })).status).toBe(200);
    });

    it("dois pedidos paralelos com o mesmo convite: so um conclui", async () => {
      const { token } = await newOwnerInvite();
      const { secret } = await startAndSecret(token);
      const body = { token, password: NEW_PASSWORD, code: totpCode(secret, stepOf(clock())) };

      const results = await Promise.all([complete(body), complete(body)]);

      expect(results.map((r) => r.status).sort()).toEqual([200, 400]);
      expect(await prisma.staffRecoveryCode.count()).toBe(10);
    });

    it("grava a auditoria do primeiro acesso, com IP, e a conta mostra quando foi concluido", async () => {
      const { token, staff } = await newOwnerInvite();
      const { secret } = await startAndSecret(token);
      await complete({ token, password: NEW_PASSWORD, code: totpCode(secret, stepOf(clock())) });

      const row = await prisma.auditLog.findFirstOrThrow({ where: { action: "staff.setup_completed" } });
      expect(row).toMatchObject({ entityId: staff.id, actorStaffId: staff.id, details: null });
      expect(row.ip).toBeTruthy();
      expect((await prisma.staffUser.findUniqueOrThrow({ where: { id: staff.id } })).totpEnabledAt).toEqual(clock());
    });

    it("a conta so entra no painel depois do primeiro acesso, e os codigos de recuperacao funcionam", async () => {
      const { token } = await newOwnerInvite();
      const { secret } = await startAndSecret(token);
      const before = await adminPost(app, "/api/admin/auth/login", {
        email: "brunna@example.com",
        password: NEW_PASSWORD,
        code: totpCode(secret, stepOf(clock())),
      });
      expect(before.status).toBe(401);

      const done = await complete({ token, password: NEW_PASSWORD, code: totpCode(secret, stepOf(clock())) });
      const login = await adminPost(app, "/api/admin/auth/login", {
        email: "brunna@example.com",
        password: NEW_PASSWORD,
        code: done.body.data.recoveryCodes[0],
      });
      expect(login.status).toBe(200);
      expect(login.body.data).toMatchObject({ usedRecoveryCode: true, recoveryCodesRemaining: 9 });
    });
  });

  describe("redefinir o acesso (resetStaffAccess)", () => {
    it("apaga senha, segundo fator, codigos, sessoes e bloqueios, reativa a conta e gera convite novo", async () => {
      const reception = await seedStaff({ disabled: false });
      const cookie = await signInStaff(app, reception, clock);
      const oldInvite = await prisma.staffSetupToken.create({
        data: { staffUserId: reception.id, tokenHash: "f".repeat(64), expiresAt: new Date(clock().getTime() + HOUR) },
      });
      await prisma.staffUser.update({
        where: { id: reception.id },
        data: { disabledAt: clock(), failedLoginsSinceLastLogin: 4 },
      });
      await prisma.loginAttempt.create({
        data: {
          identifierHash: hashStaffCodeFailuresIdentifier(reception.id),
          scope: "STAFF_CODE_FAILURES",
          failures: 10,
          windowStartedAt: clock(),
          lockedUntil: new Date(clock().getTime() + 24 * HOUR),
        },
      });

      const result = await resetStaffAccess({ email: reception.email }, { now: clock() });

      const row = await prisma.staffUser.findUniqueOrThrow({ where: { id: reception.id } });
      expect(row).toMatchObject({
        passwordHash: null,
        totpSecretEnc: null,
        totpEnabledAt: null,
        totpLastStep: null,
        disabledAt: null,
        failedLoginsSinceLastLogin: 0,
      });
      expect(await prisma.staffSession.count()).toBe(0);
      expect(await prisma.staffRecoveryCode.count()).toBe(0);
      expect(await prisma.loginAttempt.count({ where: { scope: "STAFF_CODE_FAILURES" } })).toBe(0);
      const invite = await prisma.staffSetupToken.findUniqueOrThrow({ where: { staffUserId: reception.id } });
      expect(invite.tokenHash).not.toBe(oldInvite.tokenHash);
      expect(invite.tokenHash).toBe(hashSessionToken(tokenOf(result.setupUrl)));
      expect((await staffApi(app, cookie).get("/api/admin/auth/me")).status).toBe(401);

      const audit = await prisma.auditLog.findFirstOrThrow({ where: { action: "staff.access_reset" } });
      expect(audit).toMatchObject({ entityId: reception.id, details: '{"via":"SCRIPT"}' });
    });

    it("a conta redefinida conclui o primeiro acesso de novo e volta a entrar", async () => {
      const reception = await seedStaff();
      const result = await resetStaffAccess({ email: reception.email }, { now: clock() });
      const token = tokenOf(result.setupUrl);

      // O acesso antigo morreu.
      expect((await loginStaff(app, reception, { now: clock })).status).toBe(401);

      const { secret } = await startAndSecret(token);
      await complete({ token, password: NEW_PASSWORD, code: totpCode(secret, stepOf(clock())) });
      clock.advance(30_000);
      const login = await adminPost(app, "/api/admin/auth/login", {
        email: reception.email,
        password: NEW_PASSWORD,
        code: totpCode(secret, stepOf(clock())),
      });
      expect(login.status).toBe(200);
    });

    it("conta bloqueada por codigos errados volta a entrar depois da redefinicao", async () => {
      const reception = await seedStaff();
      for (let i = 0; i < 10; i += 1) {
        await loginStaff(app, reception, { now: clock, code: "000000" });
        await settle(app);
        clock.advance(16 * 60 * 1000);
      }
      expect((await loginStaff(app, reception, { now: clock })).status).toBe(429);

      const result = await resetStaffAccess({ email: reception.email }, { now: clock() });
      const token = tokenOf(result.setupUrl);
      const { secret } = await startAndSecret(token);
      await complete({ token, password: NEW_PASSWORD, code: totpCode(secret, stepOf(clock())) });
      clock.advance(30_000);
      const login = await adminPost(app, "/api/admin/auth/login", {
        email: reception.email,
        password: NEW_PASSWORD,
        code: totpCode(secret, stepOf(clock())),
      });
      expect(login.status).toBe(200);
    });

    it("e-mail sem conta: 404, sem alterar nada", async () => {
      await expect(resetStaffAccess({ email: "ninguem@example.com" })).rejects.toMatchObject({
        status: 404,
        code: "STAFF_NOT_FOUND",
      });
      await expect(resetStaffAccess({ email: "invalido" })).rejects.toMatchObject({ status: 422 });
    });
  });
});
