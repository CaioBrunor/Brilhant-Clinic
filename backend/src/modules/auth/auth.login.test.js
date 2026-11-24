import bcrypt from "bcrypt";
import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../database/prisma.js";
import { hashLoginIdentifier } from "../../utils/crypto.js";
import { retryAfterSeconds } from "./auth.service.js";
import {
  cookieFrom,
  get,
  loginUser,
  makeApp,
  registerUser,
  resetDb,
  tokenFrom,
  validUser,
} from "../../../test/helpers.js";

const WRONG = { password: "senha-errada-123" };
const GENERIC_401 = "E-mail ou senha incorretos.";
const GENERIC_429 = "Muitas tentativas. Tente novamente mais tarde.";

describe("POST /api/auth/login", () => {
  const app = makeApp();
  beforeEach(async () => {
    await resetDb();
    await registerUser(app);
  });
  afterEach(() => vi.restoreAllMocks());

  describe("sucesso e cookie", () => {
    it("devolve 200 com o usuario, sem hash, e define o cookie de sessao", async () => {
      const res = await loginUser(app);

      expect(res.status).toBe(200);
      const user = await prisma.user.findFirst();
      expect(res.body).toEqual({
        data: {
          user: { id: user.id, name: "Maria Souza", email: "maria@example.com", phone: "+5583988081231" },
        },
      });
      expect(JSON.stringify(res.body)).not.toContain("passwordHash");
      expect(JSON.stringify(res.body)).not.toContain("$2");
    });

    it("cookie de sessao (sem Max-Age nem Expires) com HttpOnly, SameSite=Lax, Path=/, sem Domain e sem Secure fora de producao", async () => {
      const res = await loginUser(app);
      const raw = res.headers["set-cookie"][0];

      expect(raw).toMatch(/^sid=[A-Za-z0-9_-]{43};/);
      expect(raw).toContain("HttpOnly");
      expect(raw).toContain("SameSite=Lax");
      expect(raw).toContain("Path=/");
      expect(raw).not.toMatch(/Max-Age=/i);
      expect(raw).not.toMatch(/Expires=/i);
      expect(raw).not.toMatch(/Domain=/i);
      expect(raw).not.toContain("Secure");
    });

    it("grava no banco so o SHA-256 do token, nunca o token", async () => {
      const res = await loginUser(app);
      const token = tokenFrom(res);
      const sessions = await prisma.session.findMany();

      expect(sessions).toHaveLength(1);
      expect(sessions[0].tokenHash).toBe(createHash("sha256").update(token).digest("hex"));
      expect(sessions[0].tokenHash).not.toBe(token);
      const lifetime = sessions[0].expiresAt.getTime() - sessions[0].createdAt.getTime();
      expect(lifetime).toBe(5 * 60 * 60 * 1000);
    });

    it("aceita e-mail com maiusculas e espacos", async () => {
      const res = await loginUser(app, { email: "  MARIA@Example.com " });
      expect(res.status).toBe(200);
    });
  });

  describe("credenciais incorretas", () => {
    it("responde 401 identico para senha errada e para e-mail inexistente", async () => {
      const wrongPassword = await loginUser(app, WRONG);
      const unknownEmail = await loginUser(app, { email: "ninguem@example.com" });

      expect(wrongPassword.status).toBe(401);
      expect(unknownEmail.status).toBe(401);
      expect(unknownEmail.body).toEqual(wrongPassword.body);
      expect(wrongPassword.body.error.message).toBe(GENERIC_401);
      expect(wrongPassword.headers["set-cookie"]).toBeUndefined();
      expect(unknownEmail.headers["set-cookie"]).toBeUndefined();
    });

    it("roda bcrypt.compare tambem para e-mail inexistente, com hash ficticio do mesmo custo", async () => {
      const compareSpy = vi.spyOn(bcrypt, "compare");
      await loginUser(app, { email: "ninguem@example.com" });

      expect(compareSpy).toHaveBeenCalledTimes(1);
      const usedHash = compareSpy.mock.calls[0][1];
      expect(usedHash).toMatch(/^\$2[aby]\$04\$/);
      expect(usedHash).toHaveLength(60);
    });

    it("trata senha acima de 72 bytes como incorreta (401 generico)", async () => {
      const res = await loginUser(app, { password: "a".repeat(80) });
      expect(res.status).toBe(401);
      expect(res.body.error.message).toBe(GENERIC_401);
    });

    it("rejeita corpo com campos ausentes ou extras (422)", async () => {
      expect((await loginUser(app, { password: undefined })).status).toBe(422);
      expect((await loginUser(app, { role: "ADMIN" })).status).toBe(422);
    });
  });

  describe("bloqueio por identificador", () => {
    async function failTimes(n, overrides = WRONG) {
      const statuses = [];
      for (let i = 0; i < n; i += 1) statuses.push((await loginUser(app, overrides)).status);
      return statuses;
    }

    it("5 falhas bloqueiam; a 6a tentativa recebe 429 com Retry-After, mesmo com a senha correta", async () => {
      expect(await failTimes(5)).toEqual([401, 401, 401, 401, 401]);

      const blocked = await loginUser(app); // senha CORRETA
      expect(blocked.status).toBe(429);
      expect(blocked.body.error.message).toBe(GENERIC_429);
      expect(blocked.headers["set-cookie"]).toBeUndefined();
      const retryAfter = Number(blocked.headers["retry-after"]);
      expect(retryAfter).toBeGreaterThan(0);
      expect(retryAfter).toBeLessThanOrEqual(15 * 60);
    });

    it("bloqueia e-mail sem conta do mesmo jeito (nao revela quem tem cadastro)", async () => {
      const unknown = { email: "ninguem@example.com", password: "qualquer-senha-123" };
      await failTimes(5, unknown);
      const blockedUnknown = await loginUser(app, unknown);

      await failTimes(5);
      const blockedKnown = await loginUser(app, WRONG);

      expect(blockedUnknown.status).toBe(429);
      expect(blockedKnown.status).toBe(429);
      expect(blockedUnknown.body).toEqual(blockedKnown.body);
      expect(Math.abs(Number(blockedUnknown.headers["retry-after"]) - Number(blockedKnown.headers["retry-after"]))).toBeLessThanOrEqual(2);
    });

    it("guarda o HMAC do e-mail, nunca o e-mail", async () => {
      await failTimes(1);
      const rows = await prisma.loginAttempt.findMany();
      expect(rows).toHaveLength(1);
      expect(rows[0].identifierHash).toBe(hashLoginIdentifier(validUser.email));
      expect(rows[0].identifierHash).toMatch(/^[0-9a-f]{64}$/);
    });

    it("desbloqueia quando o prazo passa", async () => {
      await failTimes(5);
      expect((await loginUser(app)).status).toBe(429);

      const past = new Date(Date.now() - 16 * 60 * 1000);
      await prisma.loginAttempt.updateMany({ data: { lockedUntil: past, windowStartedAt: past } });

      expect((await loginUser(app)).status).toBe(200);
    });

    it("login correto zera o contador", async () => {
      await failTimes(4);
      expect((await loginUser(app)).status).toBe(200);
      expect(await prisma.loginAttempt.count()).toBe(0);
      expect(await failTimes(4)).toEqual([401, 401, 401, 401]);
    });

    it("a janela de 15 min recomeca a contagem", async () => {
      await failTimes(4);
      const past = new Date(Date.now() - 16 * 60 * 1000);
      await prisma.loginAttempt.updateMany({ data: { windowStartedAt: past } });

      expect(await failTimes(4)).toEqual([401, 401, 401, 401]);
    });

    it("tentativas paralelas nao ultrapassam o limite: so 5 chegam a conferir a senha", async () => {
      const results = await Promise.all(Array.from({ length: 20 }, () => loginUser(app, WRONG)));
      const statuses = results.map((r) => r.status);

      expect(statuses.filter((s) => s === 401)).toHaveLength(5);
      expect(statuses.filter((s) => s === 429)).toHaveLength(15);
    });

    it("tentativas paralelas com a senha certa tambem respeitam o limite do bloqueio", async () => {
      await failTimes(4);
      const results = await Promise.all(
        Array.from({ length: 10 }, (_, i) => loginUser(app, i === 0 ? {} : WRONG)),
      );
      // Exatamente uma tentativa chega a conferir a senha (a 5a); as outras 9 sao bloqueadas.
      expect(results.filter((r) => r.status !== 429)).toHaveLength(1);
      expect(results.filter((r) => r.status === 429)).toHaveLength(9);
    });
  });

  describe("rotacao e limite de sessoes", () => {
    it("emite token novo e apaga a sessao do cookie anterior", async () => {
      const first = await loginUser(app);
      const second = await loginUser(app, {}, { Cookie: cookieFrom(first) });

      expect(tokenFrom(second)).not.toBe(tokenFrom(first));
      expect(await prisma.session.count()).toBe(1);
      expect((await get(app, "/api/auth/me", { Cookie: cookieFrom(first) })).status).toBe(401);
      expect((await get(app, "/api/auth/me", { Cookie: cookieFrom(second) })).status).toBe(200);
    });

    it("mantem no maximo 5 sessoes por usuario, apagando a mais antiga", async () => {
      const base = Date.now() - 60 * 1000;
      const logins = [];
      for (let i = 0; i < 6; i += 1) {
        const res = await loginUser(app);
        // createdAt explicito: a ordem "mais antiga" nao depende do relogio nem de pausas.
        await prisma.session.update({
          where: { tokenHash: createHash("sha256").update(tokenFrom(res)).digest("hex") },
          data: { createdAt: new Date(base + i * 1000) },
        });
        logins.push(res);
      }

      expect(await prisma.session.count()).toBe(5);
      expect((await get(app, "/api/auth/me", { Cookie: cookieFrom(logins[0]) })).status).toBe(401);
      for (const login of logins.slice(1)) {
        expect((await get(app, "/api/auth/me", { Cookie: cookieFrom(login) })).status).toBe(200);
      }
    });

    it("logins paralelos da mesma conta terminam com no maximo 5 sessoes", async () => {
      // Mais de 5 logins paralelos esbarrariam no bloqueio por identificador; por isso,
      // primeiro 5 sessoes e depois 5 logins simultaneos que precisam apagar as antigas.
      for (let i = 0; i < 5; i += 1) await loginUser(app);
      const results = await Promise.all(Array.from({ length: 5 }, () => loginUser(app)));
      expect(results.every((r) => r.status === 200)).toBe(true);
      expect(await prisma.session.count()).toBe(5);
    });

    it("sessoes vencidas nao ocupam as 5 vagas", async () => {
      const user = await prisma.user.findFirst();
      const past = new Date(Date.now() - 10 * 60 * 60 * 1000);
      await prisma.session.createMany({
        data: Array.from({ length: 4 }, (_, i) => ({
          userId: user.id,
          tokenHash: String(i).repeat(64),
          createdAt: past,
          lastSeenAt: past,
          expiresAt: past,
        })),
      });
      const valid = [];
      for (let i = 0; i < 4; i += 1) valid.push(await loginUser(app));

      // As 4 sessoes validas sobrevivem; as vencidas nao empurraram nenhuma para fora.
      for (const login of valid) {
        expect((await get(app, "/api/auth/me", { Cookie: cookieFrom(login) })).status).toBe(200);
      }
    });

    it("rotacao com o cookie de OUTRO usuario apaga aquela sessao e emite a sessao do usuario certo", async () => {
      await registerUser(app, { email: "joao@example.com", name: "Joao Lima" });
      const joao = await loginUser(app, { email: "joao@example.com" });

      const maria = await loginUser(app, {}, { Cookie: cookieFrom(joao) });

      expect(maria.status).toBe(200);
      expect(maria.body.data.user.email).toBe("maria@example.com");
      expect((await get(app, "/api/auth/me", { Cookie: cookieFrom(joao) })).status).toBe(401);
      const me = await get(app, "/api/auth/me", { Cookie: cookieFrom(maria) });
      expect(me.body.data.user.email).toBe("maria@example.com");
    });
  });

  describe("variacoes do e-mail nao driblam o bloqueio nem autenticam", () => {
    const variants = [
      ["acentuado", "mariá@example.com"],
      ["com espaco de largura zero", "mar​ia@example.com"],
      ["com joiner de largura zero", "maria‍@example.com"],
      ["com caractere de largura total", "maria@example.com．"],
      ["com hifen suave", "mar­ia@example.com"],
    ];

    it.each(variants)("e-mail %s com a senha correta da conta real: 401 generico", async (_name, email) => {
      const res = await loginUser(app, { email });
      expect(res.status).toBe(401);
      expect(res.body.error.message).toBe(GENERIC_401);
      expect(res.headers["set-cookie"]).toBeUndefined();
      expect(await prisma.session.count()).toBe(0);
    });

    it("e-mail invalido conta a falha e roda o bcrypt ficticio, como qualquer falha", async () => {
      const compareSpy = vi.spyOn(bcrypt, "compare");
      await loginUser(app, { email: "mariá@example.com" });

      expect(compareSpy).toHaveBeenCalledTimes(1);
      expect(compareSpy.mock.calls[0][1]).toMatch(/^\$2[aby]\$04\$/);
      expect(await prisma.loginAttempt.count()).toBe(1);
    });

    it("com a conta real bloqueada, nenhuma variacao consegue entrar", async () => {
      for (let i = 0; i < 5; i += 1) await loginUser(app, WRONG);
      expect((await loginUser(app)).status).toBe(429);

      for (const [, email] of variants) {
        const res = await loginUser(app, { email });
        expect(res.status).toBe(401);
        expect(res.headers["set-cookie"]).toBeUndefined();
      }
      expect(await prisma.session.count()).toBe(0);
    });

    it("exige igualdade exata do e-mail guardado (defesa contra colacao do banco)", async () => {
      // Simula uma conta cujo e-mail guardado difere do informado, mas que o banco (colacao
      // _ci) casaria: o login precisa recusar.
      await prisma.user.updateMany({ data: { email: "mária@example.com" } });
      const res = await loginUser(app, { email: "maria@example.com" });
      expect(res.status).toBe(401);
    });
  });

  describe("manutencao do hash e invariantes", () => {
    it("refaz o hash no login quando o custo difere do configurado", async () => {
      const oldHash = await bcrypt.hash(validUser.password, 5);
      await prisma.user.updateMany({ data: { passwordHash: oldHash } });

      expect((await loginUser(app)).status).toBe(200);

      const { passwordHash } = await prisma.user.findFirst();
      expect(bcrypt.getRounds(passwordHash)).toBe(4);
      expect(passwordHash).not.toBe(oldHash);
      expect((await loginUser(app)).status).toBe(200);
    });

    it("nao refaz o hash quando o custo ja e o configurado", async () => {
      const before = (await prisma.user.findFirst()).passwordHash;
      await loginUser(app);
      expect((await prisma.user.findFirst()).passwordHash).toBe(before);
    });

    it("linha com contador acima do limite e sem prazo e corrigida pelo SQL (429 com Retry-After)", async () => {
      await prisma.loginAttempt.create({
        data: {
          identifierHash: hashLoginIdentifier(validUser.email),
          failures: 9,
          windowStartedAt: new Date(),
          lockedUntil: null,
        },
      });
      const res = await loginUser(app);
      expect(res.status).toBe(429);
      expect(Number(res.headers["retry-after"])).toBeGreaterThan(0);
    });

    it("bloqueado sem prazo e invariante quebrada: retryAfterSeconds falha em vez de inventar um valor", () => {
      const now = new Date();
      expect(() => retryAfterSeconds(null, now)).toThrow(/inconsistente/);
      expect(retryAfterSeconds(new Date(now.getTime() + 90_000), now)).toBe(90);
      expect(retryAfterSeconds(new Date(now.getTime() - 5_000), now)).toBe(1);
    });
  });
});
