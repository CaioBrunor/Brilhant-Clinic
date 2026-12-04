import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { base32Decode, stepOf, totpCode } from "../../utils/totp.js";
import { createLogger } from "../../utils/logger.js";
import { cookieFrom, makeApp, resetDb, settle } from "../../../test/helpers.js";
import { adminPost, loginStaff, makeClock, seedStaff, staffApi } from "../../../test/staff.js";
import { createOwnerAccount } from "./staff.provisioning.js";

describe("logs do painel: nada de dado pessoal, segredo, codigo, token nem IP", () => {
  let lines;
  let clock;
  let app;

  beforeEach(async () => {
    await resetDb();
    lines = [];
    clock = makeClock();
    app = makeApp({ now: clock, logger: createLogger((line) => lines.push(line)) });
  });

  it("percorre login, falha, primeiro acesso e troca de senha sem vazar nada, e registra so o staffId opaco", async () => {
    const NEW_PASSWORD = "senha-secreta-da-carla-77";
    const staff = await seedStaff({ name: "Carla Sobrenome Unico", email: "carla.unica@example.com" });

    // Falha (senha errada e codigo errado) e sucesso.
    await loginStaff(app, staff, { now: clock, password: "senha-errada-0001" });
    await loginStaff(app, staff, { now: clock, code: "000000" });
    await settle(app);
    const login = await loginStaff(app, staff, { now: clock });
    const cookie = cookieFrom(login);
    clock.advance(30_000);
    await staffApi(app, cookie).get("/api/admin/auth/me");
    const passwordChange = await staffApi(app, cookie).post("/api/admin/auth/password", {
      currentPassword: staff.password,
      newPassword: NEW_PASSWORD,
      code: staff.codeAt(clock()),
    });
    expect(passwordChange.status).toBe(204);

    // Primeiro acesso por convite.
    const owner = await createOwnerAccount({ name: "Brunna Sobrenome Unico", email: "brunna.unica@example.com" }, { now: clock() });
    const start = await adminPost(app, "/api/admin/setup/start", { token: owner.token });
    const secret = base32Decode(start.body.data.totp.secret);
    const complete = await adminPost(app, "/api/admin/setup/complete", {
      token: owner.token,
      password: "outra-senha-secreta-88",
      code: totpCode(secret, stepOf(clock())),
    });
    expect(complete.status).toBe(200);
    await settle(app);

    const log = lines.join("\n");
    const forbidden = [
      "carla.unica", "Carla Sobrenome", "brunna.unica", "Brunna Sobrenome",
      staff.password, NEW_PASSWORD, "outra-senha-secreta-88", "senha-errada-0001",
      owner.token, start.body.data.totp.secret, cookie.split("=")[1],
      ...complete.body.data.recoveryCodes, ...staff.recoveryCodes,
      "127.0.0.1", "::1", "::ffff",
    ];
    for (const value of forbidden) expect(log, value).not.toContain(value);
    expect(log).not.toMatch(/"code":"\d{6}"/);

    // O staffId (uuid opaco) aparece nas requisicoes autenticadas.
    const requests = lines.map((line) => JSON.parse(line)).filter((entry) => entry.event === "request");
    expect(requests.some((entry) => entry.staffId === staff.id)).toBe(true);
    for (const entry of requests) expect(Object.keys(entry)).not.toContain("body");
  });

  it("falha na gravacao pos-resposta vai para o log so com nome e codigo do erro", async () => {
    const staff = await seedStaff({ email: "falha.log@example.com" });
    const original = prisma.staffUser.updateMany;
    prisma.staffUser.updateMany = async () => {
      const error = new Error("falha com falha.log@example.com no meio");
      error.code = "P9999";
      throw error;
    };
    try {
      const res = await loginStaff(app, staff, { now: clock, password: "senha-errada-0001" });
      expect(res.status).toBe(401);
      await settle(app);
    } finally {
      prisma.staffUser.updateMany = original;
    }

    const log = lines.join("\n");
    expect(log).toContain("staff_login_refusal_failed");
    expect(log).toContain("P9999");
    expect(log).not.toContain("falha.log@example.com");
  });
});
