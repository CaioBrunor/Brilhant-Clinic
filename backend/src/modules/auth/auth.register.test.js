import bcrypt from "bcrypt";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "../../database/prisma.js";
import { makeApp, registerUser, resetDb, validUser } from "../../../test/helpers.js";

const NEUTRAL = "Cadastro recebido. Entre com seu e-mail e senha.";

describe("POST /api/auth/register", () => {
  const app = makeApp();
  beforeEach(resetDb);
  afterEach(() => vi.restoreAllMocks());

  it("cria o paciente, normaliza e-mail e telefone e guarda so o hash bcrypt", async () => {
    const res = await registerUser(app, { email: "  MARIA@Example.COM ", phone: "83988081231" });

    expect(res.status).toBe(202);
    expect(res.body).toEqual({ data: { message: NEUTRAL } });
    expect(res.headers["set-cookie"]).toBeUndefined();

    const users = await prisma.user.findMany();
    expect(users).toHaveLength(1);
    expect(users[0].email).toBe("maria@example.com");
    expect(users[0].phone).toBe("+5583988081231");
    expect(users[0].passwordHash).toMatch(/^\$2[aby]\$04\$/);
    expect(users[0].passwordHash).not.toContain(validUser.password);
  });

  it("responde igual para e-mail novo e e-mail ja cadastrado, sem cookie", async () => {
    const first = await registerUser(app);
    const second = await registerUser(app, { name: "Outra Pessoa", password: "outra-senha-longa-9" });

    expect(second.status).toBe(first.status);
    expect(second.body).toEqual(first.body);
    expect(second.headers["set-cookie"]).toBeUndefined();
    expect(await prisma.user.count()).toBe(1);

    // A conta original nao foi alterada.
    const user = await prisma.user.findFirst();
    expect(user.name).toBe(validUser.name);
  });

  it("calcula o bcrypt tanto para e-mail novo quanto para existente (tempo parecido)", async () => {
    const hashSpy = vi.spyOn(bcrypt, "hash");
    await registerUser(app);
    await registerUser(app);
    expect(hashSpy).toHaveBeenCalledTimes(2);
  });

  it("cadastros simultaneos com o mesmo e-mail respondem igual e criam uma conta so", async () => {
    const results = await Promise.all(Array.from({ length: 6 }, () => registerUser(app)));
    expect(results.every((r) => r.status === 202)).toBe(true);
    expect(await prisma.user.count()).toBe(1);
  });

  it.each([["role", "ADMIN"], ["isAdmin", true], ["id", "x"]])(
    "rejeita o campo extra %s",
    async (field, value) => {
      const res = await registerUser(app, { [field]: value });
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
      expect(await prisma.user.count()).toBe(0);
    },
  );

  it("rejeita campos ausentes, e-mail e telefone invalidos", async () => {
    expect((await registerUser(app, { name: undefined })).status).toBe(422);
    expect((await registerUser(app, { email: "nao-e-email" })).status).toBe(422);
    expect((await registerUser(app, { phone: "123" })).status).toBe(422);
    expect((await registerUser(app, { name: "   " })).status).toBe(422);
    expect((await registerUser(app, { name: "a".repeat(101) })).status).toBe(422);
    expect(await prisma.user.count()).toBe(0);
  });

  it("nao ecoa o valor enviado nos detalhes de validacao", async () => {
    const res = await registerUser(app, { email: "segredo-nao-ecoar", role: "ADMIN-SECRETO" });
    const text = JSON.stringify(res.body);
    expect(text).not.toContain("segredo-nao-ecoar");
    expect(text).not.toContain("ADMIN-SECRETO");
    expect(res.body.error.details.length).toBeGreaterThan(0);
  });

  describe("senha", () => {
    it("rejeita menos de 10 caracteres", async () => {
      expect((await registerUser(app, { password: "curta123" })).status).toBe(422);
    });

    it("aceita exatamente 72 bytes e rejeita 73", async () => {
      expect((await registerUser(app, { password: "a".repeat(72) })).status).toBe(202);
      const res = await registerUser(app, { email: "b@example.com", password: "a".repeat(73) });
      expect(res.status).toBe(422);
      expect(JSON.stringify(res.body)).toContain("72 bytes");
    });

    it("conta bytes, nao caracteres: acentos passam de 72 bytes antes de 72 caracteres", async () => {
      // 36 x "é" = 72 bytes (ok); 37 = 74 bytes (rejeita), embora tenha so 37 caracteres.
      expect((await registerUser(app, { password: "é".repeat(36) })).status).toBe(202);
      const res = await registerUser(app, { email: "c@example.com", password: "é".repeat(37) });
      expect(res.status).toBe(422);
    });

    it("rejeita emoji que ultrapassa 72 bytes", async () => {
      // Cada emoji ocupa 4 bytes: 18 = 72 (ok), 19 = 76 (rejeita).
      expect((await registerUser(app, { password: "😀".repeat(18) })).status).toBe(202);
      const res = await registerUser(app, { email: "d@example.com", password: "😀".repeat(19) });
      expect(res.status).toBe(422);
    });

    it("rejeita byte NUL", async () => {
      const res = await registerUser(app, { password: "senha-valida\u0000-com-nul" });
      expect(res.status).toBe(422);
    });

    it("rejeita senha igual ao e-mail, ao nome ou ao telefone", async () => {
      expect(
        (await registerUser(app, { email: "pessoa-longa@example.com", password: "pessoa-longa@example.com" }))
          .status,
      ).toBe(422);
      expect(
        (await registerUser(app, { name: "Maria Aparecida Souza", password: "maria aparecida souza" })).status,
      ).toBe(422);
      expect((await registerUser(app, { phone: "(83) 98808-1231", password: "(83) 98808-1231" })).status).toBe(422);
      expect((await registerUser(app, { phone: "(83) 98808-1231", password: "+5583988081231" })).status).toBe(422);
      expect(await prisma.user.count()).toBe(0);
    });

    it("nao exige composicao (maiusculas, numeros, simbolos)", async () => {
      expect((await registerUser(app, { password: "apenasletrasminusculas" })).status).toBe(202);
    });
  });
});
