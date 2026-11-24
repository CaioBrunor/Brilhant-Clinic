import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { makeApp, resetDb } from "../../../test/helpers.js";
import { api, signIn } from "../../../test/scheduling.js";

describe("PATCH /api/auth/me", () => {
  const app = makeApp();
  let client;
  let userId;

  beforeEach(async () => {
    await resetDb();
    const session = await signIn(app);
    client = api(app, session.cookie);
    userId = session.id;
  });

  it("altera o nome e devolve o usuario no formato de GET /me", async () => {
    const res = await client.patch("/api/auth/me", { name: "  Maria Souza Lima " });

    expect(res.status).toBe(200);
    expect(res.body.data.user).toEqual({
      id: userId,
      name: "Maria Souza Lima",
      email: "maria@example.com",
      phone: "+5583988081231",
    });
    expect((await client.get("/api/auth/me")).body.data.user.name).toBe("Maria Souza Lima");
  });

  it("normaliza o telefone para E.164, como no cadastro", async () => {
    const res = await client.patch("/api/auth/me", { phone: "(83) 3333-4444" });
    expect(res.status).toBe(200);
    expect(res.body.data.user.phone).toBe("+558333334444");
  });

  it("altera nome e telefone juntos", async () => {
    const res = await client.patch("/api/auth/me", { name: "Ana", phone: "83 99999-0000" });
    expect(res.body.data.user).toMatchObject({ name: "Ana", phone: "+5583999990000" });
  });

  it("422 para telefone invalido, nome vazio ou longo, corpo vazio", async () => {
    for (const payload of [{ phone: "123" }, { name: "   " }, { name: "a".repeat(101) }, {}]) {
      const res = await client.patch("/api/auth/me", payload);
      expect(res.status, JSON.stringify(payload)).toBe(422);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    }
  });

  it("nao permite alterar e-mail, senha, id ou outros campos (422) e nada muda", async () => {
    for (const payload of [
      { email: "outro@example.com" },
      { name: "Ana", password: "outra-senha-longa-1" },
      { id: "7b0f3c0e-5b7a-4a3e-9d1a-0c2f1f6f1a11", name: "Ana" },
    ]) {
      expect((await client.patch("/api/auth/me", payload)).status).toBe(422);
    }
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    expect(user.email).toBe("maria@example.com");
    expect(user.name).toBe("Maria Souza");
  });

  it("so altera o usuario da sessao", async () => {
    const other = await signIn(app, "joao@example.com");
    await client.patch("/api/auth/me", { name: "Novo Nome" });
    const untouched = await prisma.user.findUniqueOrThrow({ where: { id: other.id } });
    expect(untouched.name).toBe("Maria Souza");
  });

  it("401 sem sessao", async () => {
    const res = await api(app).patch("/api/auth/me", { name: "Novo Nome" });
    expect(res.status).toBe(401);
  });

  it("403 com Origin de outro site (CSRF)", async () => {
    const session = await signIn(app, "csrf@example.com");
    const res = await api(app, session.cookie)
      .patch("/api/auth/me", { name: "Invasor" })
      .set("Origin", "https://malicioso.example");
    expect(res.status).toBe(403);
  });
});
