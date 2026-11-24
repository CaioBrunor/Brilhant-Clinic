import bcrypt from "bcrypt";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../database/prisma.js";
import { hashLoginIdentifier, hashResetCode } from "../../utils/crypto.js";
import { createLogger } from "../../utils/logger.js";
import {
  codeFromMail,
  cookieFrom,
  fakeMailer,
  get,
  loginUser,
  makeApp,
  post,
  registerUser,
  resetDb,
  settle,
  validUser,
} from "../../../test/helpers.js";
import * as repository from "./auth.repository.js";
import { cleanupExpired } from "./auth.service.js";

const REQUEST = "/api/auth/password-reset/request";
const CONFIRM = "/api/auth/password-reset/confirm";

const REQUESTED = "Se houver uma conta com este e-mail, enviamos um código de 6 dígitos. Ele vale por 15 minutos.";
const UNAVAILABLE = "A recuperação de senha por e-mail está indisponível no momento. Tente mais tarde ou fale com a clínica.";
const INVALID_CODE = "Código inválido ou expirado. Confira o código ou peça um novo.";
const CHANGED = "Senha alterada. Entre com a nova senha.";
const GENERIC_429 = "Muitas tentativas. Tente novamente mais tarde.";
const SIMILAR_PASSWORD = "A senha não pode ser igual ao nome, ao e-mail ou ao telefone.";
const NEW_PASSWORD = "nova-senha-bem-longa-456";

const MINUTE = 60 * 1000;
const HOUR = 60 * MINUTE;
const wrongCodeFor = (code) => (code === "000000" ? "111111" : "000000");

describe("POST /api/auth/password-reset/request", () => {
  let app;
  let mailer;

  beforeEach(async () => {
    await resetDb();
    mailer = fakeMailer();
    app = makeApp({ mailer });
    await registerUser(app);
  });

  describe("conta existente", () => {
    it("202 com a mensagem padrao, sem cookie, e envia o e-mail com o codigo depois de responder", async () => {
      const res = await post(app, REQUEST, { email: validUser.email });

      expect(res.status).toBe(202);
      expect(res.body).toEqual({ data: { message: REQUESTED } });
      expect(res.headers["set-cookie"]).toBeUndefined();

      await settle(app);
      expect(mailer.sent).toHaveLength(1);
      const [mail] = mailer.sent;
      expect(mail.to).toBe(validUser.email);
      expect(mail.subject).toBe("Código para redefinir sua senha - Brilhant Clinic");
      expect(codeFromMail(mail)).toMatch(/^\d{6}$/);
      expect(mail.html).toContain(codeFromMail(mail));
      for (const body of [mail.text, mail.html]) {
        expect(body).toContain("15 minutos");
        expect(body).toContain("só pode ser usado uma vez");
        expect(body).toContain("ignore este e-mail");
        expect(body).not.toMatch(/https?:|href|www\./i);
      }
    });

    it("guarda so o HMAC do codigo, valido por 15 minutos, com 0 tentativas erradas", async () => {
      await post(app, REQUEST, { email: validUser.email });
      await settle(app);

      const user = await prisma.user.findFirst();
      const code = codeFromMail(mailer.sent[0]);
      const rows = await prisma.passwordResetCode.findMany();

      expect(rows).toHaveLength(1);
      expect(rows[0].userId).toBe(user.id);
      expect(rows[0].codeHash).toBe(hashResetCode(user.id, code));
      expect(rows[0].codeHash).toMatch(/^[0-9a-f]{64}$/);
      expect(rows[0].codeHash).not.toBe(code);
      expect(rows[0].failedAttempts).toBe(0);
      expect(rows[0].expiresAt.getTime() - rows[0].createdAt.getTime()).toBe(15 * MINUTE);
    });

    it("normaliza o e-mail (maiusculas e espacos)", async () => {
      const res = await post(app, REQUEST, { email: "  MARIA@Example.com " });
      expect(res.status).toBe(202);

      await settle(app);
      expect(mailer.sent).toHaveLength(1);
      expect(mailer.sent[0].to).toBe(validUser.email);
    });

    it("pedir de novo substitui o codigo anterior (um ativo por usuario) e zera as tentativas", async () => {
      await post(app, REQUEST, { email: validUser.email });
      await settle(app);
      await prisma.passwordResetCode.updateMany({ data: { failedAttempts: 3 } });

      await post(app, REQUEST, { email: validUser.email });
      await settle(app);

      const user = await prisma.user.findFirst();
      const rows = await prisma.passwordResetCode.findMany();
      expect(mailer.sent).toHaveLength(2);
      expect(rows).toHaveLength(1);
      expect(rows[0].codeHash).toBe(hashResetCode(user.id, codeFromMail(mailer.sent[1])));
      expect(rows[0].failedAttempts).toBe(0);
    });
  });

  describe("conta inexistente (nao revela quem tem cadastro)", () => {
    it("resposta identica a de e-mail com conta; sem e-mail enviado e sem codigo gravado", async () => {
      const known = await post(app, REQUEST, { email: validUser.email });
      await settle(app);
      const unknown = await post(app, REQUEST, { email: "ninguem@example.com" });
      await settle(app);

      expect(unknown.status).toBe(known.status);
      expect(unknown.body).toEqual(known.body);
      expect(unknown.headers["content-length"]).toBe(known.headers["content-length"]);
      expect(unknown.headers["set-cookie"]).toBeUndefined();
      expect(mailer.sent).toHaveLength(1);
      expect(mailer.sent[0].to).toBe(validUser.email);
      expect(await prisma.passwordResetCode.count()).toBe(1);
    });

    it("a resposta nao espera o envio do e-mail (senao o tempo revelaria a conta)", async () => {
      const hanging = { send: vi.fn(() => new Promise(() => {})) };
      const slowApp = makeApp({ mailer: hanging });

      const res = await post(slowApp, REQUEST, { email: validUser.email });

      expect(res.status).toBe(202);
      await vi.waitFor(() => expect(hanging.send).toHaveBeenCalledTimes(1));
    });
  });

  describe("falha de envio", () => {
    it("continua 202 e vai para o log so com nome e codigo do erro, sem e-mail nem codigo", async () => {
      const lines = [];
      let message;
      const failing = {
        send: async (sent) => {
          message = sent;
          throw Object.assign(new Error(`rejeitado para ${validUser.email}`), {
            code: "EAUTH",
            responseCode: 535,
          });
        },
      };
      const failingApp = makeApp({ mailer: failing, logger: createLogger((line) => lines.push(line)) });

      const res = await post(failingApp, REQUEST, { email: validUser.email });
      await settle(failingApp);

      expect(res.status).toBe(202);
      expect(res.body).toEqual({ data: { message: REQUESTED } });
      const failure = lines.map((line) => JSON.parse(line)).find((l) => l.event === "password_reset_delivery_failed");
      expect(failure).toMatchObject({ level: "error", errorName: "Error", errorCode: "EAUTH", responseCode: 535 });
      // So estes campos: nada de mensagem do erro, e-mail, codigo ou destinatario.
      expect(Object.keys(failure).sort()).toEqual(
        ["errorCode", "errorName", "event", "level", "responseCode", "time"].sort(),
      );
      expect(codeFromMail(message)).toMatch(/^\d{6}$/);
      expect(lines.join("\n")).not.toContain(validUser.email);
      expect(lines.join("\n")).not.toContain("rejeitado");
    });
  });

  describe("sem SMTP configurado", () => {
    it("503 MAIL_UNAVAILABLE igual para qualquer e-mail, sem gravar nada", async () => {
      const noMailApp = makeApp();
      const known = await post(noMailApp, REQUEST, { email: validUser.email });
      const unknown = await post(noMailApp, REQUEST, { email: "ninguem@example.com" });

      expect(known.status).toBe(503);
      expect(known.body).toEqual({ error: { code: "MAIL_UNAVAILABLE", message: UNAVAILABLE } });
      expect(unknown.status).toBe(503);
      expect(unknown.body).toEqual(known.body);
      expect(await prisma.passwordResetCode.count()).toBe(0);
      expect(await prisma.loginAttempt.count()).toBe(0);
    });

    it("e-mail invalido continua sendo 422", async () => {
      const res = await post(makeApp(), REQUEST, { email: "nao-e-email" });
      expect(res.status).toBe(422);
    });
  });

  describe("validacao", () => {
    it.each([
      ["sem e-mail", {}],
      ["e-mail sem formato", { email: "nao-e-email" }],
      ["e-mail que nao e texto", { email: 123 }],
      ["e-mail acentuado", { email: "mariá@example.com" }],
      ["campo extra", { email: validUser.email, role: "ADMIN" }],
    ])("422 VALIDATION_ERROR: %s", async (_name, body) => {
      const res = await post(app, REQUEST, body);

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
      expect(res.body.error.details.length).toBeGreaterThan(0);
      await settle(app);
      expect(mailer.sent).toHaveLength(0);
      expect(await prisma.loginAttempt.count()).toBe(0);
    });

    it("nao ecoa o valor enviado", async () => {
      const res = await post(app, REQUEST, { email: "segredo-nao-ecoar" });
      expect(JSON.stringify(res.body)).not.toContain("segredo-nao-ecoar");
    });

    it("rejeita POST sem Origin (checagem de origem tambem vale aqui)", async () => {
      const res = await request(app).post(REQUEST).send({ email: validUser.email });
      expect(res.status).toBe(403);
    });
  });

  describe("limite por identificador (3 pedidos por hora)", () => {
    it("o 4o pedido recebe 429 TOO_MANY_ATTEMPTS com Retry-After; so 3 e-mails saem", async () => {
      const statuses = [];
      for (let i = 0; i < 3; i += 1) statuses.push((await post(app, REQUEST, { email: validUser.email })).status);
      const blocked = await post(app, REQUEST, { email: validUser.email });
      await settle(app);

      expect(statuses).toEqual([202, 202, 202]);
      expect(blocked.status).toBe(429);
      expect(blocked.body).toEqual({ error: { code: "TOO_MANY_ATTEMPTS", message: GENERIC_429 } });
      const retryAfter = Number(blocked.headers["retry-after"]);
      expect(retryAfter).toBeGreaterThan(0);
      expect(retryAfter).toBeLessThanOrEqual(60 * 60);
      expect(mailer.sent).toHaveLength(3);
    });

    it("conta tambem e-mail sem conta e responde igual (nao revela quem tem cadastro)", async () => {
      const email = "ninguem@example.com";
      for (let i = 0; i < 3; i += 1) expect((await post(app, REQUEST, { email })).status).toBe(202);
      const blockedUnknown = await post(app, REQUEST, { email });

      for (let i = 0; i < 3; i += 1) await post(app, REQUEST, { email: validUser.email });
      const blockedKnown = await post(app, REQUEST, { email: validUser.email });

      expect(blockedUnknown.status).toBe(429);
      expect(blockedKnown.status).toBe(429);
      expect(blockedUnknown.body).toEqual(blockedKnown.body);
      expect(Math.abs(Number(blockedUnknown.headers["retry-after"]) - Number(blockedKnown.headers["retry-after"]))).toBeLessThanOrEqual(2);
    });

    it("guarda so um HMAC, diferente do identificador do login, e nao interfere no login", async () => {
      for (let i = 0; i < 4; i += 1) await post(app, REQUEST, { email: validUser.email });

      const rows = await prisma.loginAttempt.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0].identifierHash).toMatch(/^[0-9a-f]{64}$/);
      expect(rows[0].identifierHash).not.toBe(hashLoginIdentifier(validUser.email));
      // Bloqueado para pedir codigo, mas o login normal segue livre.
      expect((await loginUser(app)).status).toBe(200);
    });

    it("o bloqueio do login nao impede pedir o codigo", async () => {
      for (let i = 0; i < 6; i += 1) await loginUser(app, { password: "senha-errada-123" });
      expect((await loginUser(app)).status).toBe(429);

      expect((await post(app, REQUEST, { email: validUser.email })).status).toBe(202);
    });

    it("volta a aceitar pedidos quando o prazo passa", async () => {
      for (let i = 0; i < 4; i += 1) await post(app, REQUEST, { email: validUser.email });
      expect((await post(app, REQUEST, { email: validUser.email })).status).toBe(429);

      const past = new Date(Date.now() - 61 * MINUTE);
      await prisma.loginAttempt.updateMany({ data: { lockedUntil: past, windowStartedAt: past } });

      expect((await post(app, REQUEST, { email: validUser.email })).status).toBe(202);
    });
  });

  describe("limite por IP", () => {
    it("429 TOO_MANY_REQUESTS com Retry-After depois do limite", async () => {
      const limitedApp = makeApp({ mailer, limits: { passwordResetRequest: { limit: 2 } } });
      const statuses = [];
      for (const email of ["a@example.com", "b@example.com", "c@example.com"]) {
        statuses.push((await post(limitedApp, REQUEST, { email })).status);
      }
      const blocked = await post(limitedApp, REQUEST, { email: "d@example.com" });

      expect(statuses).toEqual([202, 202, 429]);
      expect(blocked.body).toEqual({ error: { code: "TOO_MANY_REQUESTS", message: GENERIC_429 } });
      expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
    });
  });
});

describe("POST /api/auth/password-reset/confirm", () => {
  let app;
  let mailer;

  beforeEach(async () => {
    await resetDb();
    mailer = fakeMailer();
    app = makeApp({ mailer });
    await registerUser(app);
  });

  async function requestCode(email = validUser.email) {
    await post(app, REQUEST, { email });
    await settle(app);
    return codeFromMail(mailer.sent.at(-1));
  }

  const confirm = (body, target = app) =>
    post(target, CONFIRM, { email: validUser.email, password: NEW_PASSWORD, ...body });

  const resetRow = () => prisma.passwordResetCode.findFirst();

  describe("sucesso", () => {
    it("troca a senha, apaga o codigo e todas as sessoes e nao cria sessao nem cookie", async () => {
      const cookies = [cookieFrom(await loginUser(app)), cookieFrom(await loginUser(app, { remember: true }))];
      expect(await prisma.session.count()).toBe(2);
      const code = await requestCode();

      const res = await confirm({ code });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({ data: { message: CHANGED } });
      expect(res.headers["set-cookie"]).toBeUndefined();

      const { passwordHash, emailVerifiedAt } = await prisma.user.findFirst();
      expect(await bcrypt.compare(NEW_PASSWORD, passwordHash)).toBe(true);
      expect(await bcrypt.compare(validUser.password, passwordHash)).toBe(false);
      expect(passwordHash).toMatch(/^\$2[aby]\$04\$/);
      // Acertar o codigo prova a posse do e-mail.
      expect(emailVerifiedAt).toBeInstanceOf(Date);
      expect(await prisma.session.count()).toBe(0);
      expect(await prisma.passwordResetCode.count()).toBe(0);
      for (const cookie of cookies) {
        expect((await get(app, "/api/auth/me", { Cookie: cookie })).status).toBe(401);
      }
      expect((await loginUser(app)).status).toBe(401); // senha antiga
      expect((await loginUser(app, { password: NEW_PASSWORD })).status).toBe(200);
    });

    it("zera o bloqueio de login daquele identificador", async () => {
      for (let i = 0; i < 5; i += 1) await loginUser(app, { password: "senha-errada-123" });
      expect((await loginUser(app)).status).toBe(429);
      const code = await requestCode();

      expect((await confirm({ code })).status).toBe(200);

      expect(
        await prisma.loginAttempt.findUnique({ where: { identifierHash: hashLoginIdentifier(validUser.email) } }),
      ).toBeNull();
      expect((await loginUser(app, { password: NEW_PASSWORD })).status).toBe(200);
    });

    it("normaliza o e-mail e ignora espacos em volta do codigo", async () => {
      const code = await requestCode();
      const res = await confirm({ email: "  MARIA@Example.com ", code: ` ${code} ` });
      expect(res.status).toBe(200);
    });

    it("o codigo e amarrado ao usuario: o codigo de uma conta nao serve para outra", async () => {
      await registerUser(app, { email: "joao@example.com", name: "Joao Lima" });
      const codeOfMaria = await requestCode(validUser.email);

      const res = await confirm({ email: "joao@example.com", code: codeOfMaria });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("INVALID_RESET_CODE");
      const maria = await prisma.user.findUnique({ where: { email: validUser.email } });
      expect((await resetRow()).userId).toBe(maria.id);
      expect((await resetRow()).failedAttempts).toBe(0);
      expect(await bcrypt.compare(validUser.password, maria.passwordHash)).toBe(true);
    });

    it("funciona mesmo sem SMTP configurado (so o pedido depende do e-mail)", async () => {
      const noMailApp = makeApp();
      const user = await prisma.user.findFirst();
      await prisma.passwordResetCode.create({
        data: {
          userId: user.id,
          codeHash: hashResetCode(user.id, "123456"),
          expiresAt: new Date(Date.now() + 10 * MINUTE),
        },
      });

      expect((await confirm({ code: "123456" }, noMailApp)).status).toBe(200);
    });
  });

  describe("codigo invalido (mesma resposta para todos os casos)", () => {
    const invalidBody = { error: { code: "INVALID_RESET_CODE", message: INVALID_CODE } };

    it("codigo errado: 400, conta a tentativa e nao troca a senha", async () => {
      const code = await requestCode();
      const res = await confirm({ code: wrongCodeFor(code) });

      expect(res.status).toBe(400);
      expect(res.body).toEqual(invalidBody);
      expect(res.headers["set-cookie"]).toBeUndefined();
      expect((await resetRow()).failedAttempts).toBe(1);
      expect((await loginUser(app)).status).toBe(200); // senha antiga segue valendo
    });

    it("na 5a tentativa errada o codigo e apagado, e nem o certo funciona mais", async () => {
      const code = await requestCode();
      const wrong = wrongCodeFor(code);

      for (let i = 1; i <= 4; i += 1) {
        expect((await confirm({ code: wrong })).status).toBe(400);
        expect((await resetRow()).failedAttempts).toBe(i);
      }
      expect((await confirm({ code: wrong })).status).toBe(400);
      expect(await prisma.passwordResetCode.count()).toBe(0);

      const afterwards = await confirm({ code });
      expect(afterwards.status).toBe(400);
      expect(afterwards.body).toEqual(invalidBody);
      expect((await loginUser(app)).status).toBe(200);
    });

    it("4 erradas e a 5a certa ainda troca a senha", async () => {
      const code = await requestCode();
      for (let i = 0; i < 4; i += 1) await confirm({ code: wrongCodeFor(code) });

      expect((await confirm({ code })).status).toBe(200);
    });

    it("pedir um codigo novo devolve as 5 tentativas", async () => {
      const first = await requestCode();
      for (let i = 0; i < 4; i += 1) await confirm({ code: wrongCodeFor(first) });

      const second = await requestCode();
      expect((await resetRow()).failedAttempts).toBe(0);
      expect((await confirm({ code: second })).status).toBe(200);
    });

    it("codigo vencido: 400", async () => {
      const code = await requestCode();
      await prisma.passwordResetCode.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });

      const res = await confirm({ code });

      expect(res.status).toBe(400);
      expect(res.body).toEqual(invalidBody);
      expect((await loginUser(app)).status).toBe(200);
    });

    it("codigo ja usado: 400, e a senha continua a nova", async () => {
      const code = await requestCode();
      expect((await confirm({ code })).status).toBe(200);

      const reused = await confirm({ code, password: "outra-senha-bem-longa-789" });

      expect(reused.status).toBe(400);
      expect(reused.body).toEqual(invalidBody);
      expect((await loginUser(app, { password: NEW_PASSWORD })).status).toBe(200);
    });

    it("sem pedido, e-mail sem conta e conta sem codigo respondem igual a codigo errado", async () => {
      const code = await requestCode();
      const wrong = await confirm({ code: wrongCodeFor(code) });
      await registerUser(app, { email: "joao@example.com", name: "Joao Lima" });

      const withoutRequest = await confirm({ email: "joao@example.com", code });
      const noAccount = await confirm({ email: "ninguem@example.com", code });

      for (const res of [wrong, withoutRequest, noAccount]) {
        expect(res.status).toBe(400);
        expect(res.body).toEqual(invalidBody);
        expect(res.headers["set-cookie"]).toBeUndefined();
      }
    });

    it("tentativas paralelas nao passam do limite: depois de 12 palpites o codigo certo ja foi apagado", async () => {
      const code = await requestCode();
      const guesses = Array.from({ length: 13 }, (_, i) => String(100000 + i)).filter((c) => c !== code).slice(0, 12);

      const results = await Promise.all(guesses.map((guess) => confirm({ code: guess })));

      expect(results.every((res) => res.status === 400)).toBe(true);
      expect(await prisma.passwordResetCode.count()).toBe(0);
      expect((await confirm({ code })).status).toBe(400);
    });

    it("claimResetAttempt: de 8 chamadas paralelas, so 5 recebem tentativa (o resto recebe null)", async () => {
      await requestCode();
      const { userId } = await resetRow();

      const results = await Promise.all(
        Array.from({ length: 8 }, () => repository.claimResetAttempt(userId, new Date(), 5)),
      );

      expect(results.filter((row) => row !== null)).toHaveLength(5);
      expect(results.filter((row) => row === null)).toHaveLength(3);
      expect((await resetRow()).failedAttempts).toBe(5);
    });

    it("dois envios paralelos do codigo certo: so um troca a senha (uso unico)", async () => {
      const code = await requestCode();
      const passwords = ["senha-da-corrida-um-111", "senha-da-corrida-dois-222"];

      const results = await Promise.all(passwords.map((password) => confirm({ code, password })));

      expect(results.map((res) => res.status).sort()).toEqual([200, 400]);
      const winner = passwords[results.findIndex((res) => res.status === 200)];
      const loser = passwords[results.findIndex((res) => res.status === 400)];
      expect((await loginUser(app, { password: winner })).status).toBe(200);
      expect((await loginUser(app, { password: loser })).status).toBe(401);
    });
  });

  describe("validacao (422)", () => {
    it.each([
      ["codigo com 5 digitos", { code: "12345" }, "code"],
      ["codigo com 7 digitos", { code: "1234567" }, "code"],
      ["codigo com letras", { code: "12345a" }, "code"],
      ["codigo numerico (nao texto)", { code: 123456 }, "code"],
      ["codigo ausente", { code: undefined }, "code"],
      ["senha curta", { password: "curta123" }, "password"],
      ["senha acima de 72 bytes", { password: "é".repeat(37) }, "password"],
      ["senha com NUL", { password: "senha-valida\u0000-com-nul" }, "password"],
      ["senha ausente", { password: undefined }, "password"],
      ["e-mail sem formato", { email: "nao-e-email" }, "email"],
      ["e-mail ausente", { email: undefined }, "email"],
      ["campo extra", { role: "ADMIN" }, ""],
    ])("%s", async (_name, overrides, field) => {
      const code = await requestCode();
      const res = await confirm({ code, ...overrides });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
      expect(res.body.error.details.map((d) => d.field)).toContain(field === "" ? null : field);
      // A validacao vem antes: nao gasta tentativa nem apaga o codigo.
      expect((await resetRow()).failedAttempts).toBe(0);
    });

    it("nao ecoa a senha nem o codigo enviados", async () => {
      const res = await confirm({ code: "abcdef", password: "senha-curta" });
      const text = JSON.stringify(res.body);
      expect(text).not.toContain("abcdef");
      expect(text).not.toContain("senha-curta");
    });

    it("rejeita POST sem Origin", async () => {
      const res = await request(app).post(CONFIRM).send({ email: validUser.email, code: "123456", password: NEW_PASSWORD });
      expect(res.status).toBe(403);
    });
  });

  describe("senha igual aos dados do cadastro", () => {
    it.each([
      ["ao e-mail", validUser.email],
      ["ao nome", "Maria Souza"],
      ["ao telefone", "(83) 98808-1231"],
    ])("com o codigo certo: 422 no campo password, igual ao cadastro, sem gastar o codigo (%s)", async (_name, password) => {
      const code = await requestCode();

      const res = await confirm({ code, password });

      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
      expect(res.body.error.details).toEqual([{ field: "password", message: SIMILAR_PASSWORD }]);
      const row = await resetRow();
      expect(row).not.toBeNull();
      expect(row.failedAttempts).toBe(0);

      expect((await confirm({ code })).status).toBe(200);
    });

    it("sem o codigo certo e 400, nao 422 (senao revelaria que a conta existe)", async () => {
      const code = await requestCode();
      const wrong = wrongCodeFor(code);

      const known = await confirm({ code: wrong, password: validUser.email });
      const unknown = await confirm({ email: "ninguem@example.com", code: wrong, password: "ninguem@example.com" });

      expect(known.status).toBe(400);
      expect(unknown.status).toBe(400);
      expect(unknown.body).toEqual(known.body);
    });
  });

  describe("limite por IP", () => {
    it("429 TOO_MANY_REQUESTS com Retry-After depois do limite", async () => {
      const limitedApp = makeApp({ mailer, limits: { passwordResetConfirm: { limit: 2 } } });
      const statuses = [];
      for (let i = 0; i < 3; i += 1) statuses.push((await confirm({ code: "123456" }, limitedApp)).status);

      expect(statuses).toEqual([400, 400, 429]);
      const blocked = await confirm({ code: "123456" }, limitedApp);
      expect(blocked.body).toEqual({ error: { code: "TOO_MANY_REQUESTS", message: GENERIC_429 } });
      expect(Number(blocked.headers["retry-after"])).toBeGreaterThan(0);
    });
  });

  describe("limpeza", () => {
    it("a rotina apaga codigos vencidos e preserva os validos", async () => {
      await registerUser(app, { email: "joao@example.com", name: "Joao Lima" });
      const [maria, joao] = await Promise.all(
        ["maria@example.com", "joao@example.com"].map((email) => prisma.user.findUnique({ where: { email } })),
      );
      await prisma.passwordResetCode.createMany({
        data: [
          { userId: maria.id, codeHash: "a".repeat(64), expiresAt: new Date(Date.now() - MINUTE) },
          { userId: joao.id, codeHash: "b".repeat(64), expiresAt: new Date(Date.now() + HOUR) },
        ],
      });

      const result = await cleanupExpired();

      expect(result.resetCodes).toBe(1);
      expect((await prisma.passwordResetCode.findMany()).map((row) => row.userId)).toEqual([joao.id]);
    });

    it("apagar o usuario apaga o codigo (ON DELETE CASCADE)", async () => {
      await requestCode();
      await prisma.user.deleteMany();
      expect(await prisma.passwordResetCode.count()).toBe(0);
    });
  });
});
