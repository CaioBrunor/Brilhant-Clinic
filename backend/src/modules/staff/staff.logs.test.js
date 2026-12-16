import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { base32Decode, stepOf, totpCode } from "../../utils/totp.js";
import { createLogger } from "../../utils/logger.js";
import { cookieFrom, makeApp, resetDb, settle } from "../../../test/helpers.js";
import { seedClinic } from "../../../test/scheduling.js";
import { adminPost, loginStaff, makeClock, seedStaff, signInStaff, staffApi } from "../../../test/staff.js";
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

  // Secao 12.1 ("Auditoria e logs"): o log capturado nao tem nome, telefone, e-mail, valores,
  // codigo, token nem IP, em NENHUM fluxo do painel (agenda, bloqueios, financeiro, estoque, equipe).
  it("agenda, bloqueios, financeiro, estoque e convite: nada de nome, telefone, e-mail, valor, motivo, codigo, link nem IP", async () => {
    const clinic = await seedClinic();
    const owner = await seedStaff({ role: "OWNER", name: "Dona Sobrenome Raro", email: "dona.rara@example.com" });
    const reception = await seedStaff({ name: "Recepcao Sobrenome Raro", email: "recepcao.rara@example.com" });
    const asOwner = staffApi(app, await signInStaff(app, owner, clock));
    const asReception = staffApi(app, await signInStaff(app, reception, clock));

    const offsite = (who, date, time) =>
      who.post("/api/admin/appointments", {
        serviceId: clinic.short.id,
        professionalId: clinic.professional.id,
        date,
        time,
        guestName: "Paciente Avulso Sigiloso",
        guestPhone: "(83) 98877-6655",
      });

    // Recepcao registra, proprietaria aprova (a data de "hoje" do relogio de teste e 2031-03-03).
    const pending = await offsite(asReception, "2031-03-04", "10:00");
    expect(pending.status).toBe(201);
    const approved = await asOwner.post(`/api/admin/appointments/${pending.body.data.appointment.id}/approve`);
    expect(approved.status).toBe(200);
    // Uma consulta ja ocorrida: a proprietaria informa o valor (conclui a consulta).
    const past = await offsite(asOwner, "2031-03-03", "09:00");
    expect(past.status).toBe(201);
    const income = await asOwner.put(`/api/admin/finance/appointments/${past.body.data.appointment.id}/income`, { amountCents: 987654 });
    expect(income.status).toBe(200);

    expect(
      (
        await asOwner.post("/api/admin/finance/entries", {
          kind: "EXPENSE",
          amountCents: 424242,
          occurredOn: "2031-03-03",
          category: "Categoria Rara Unica",
          description: "descricao rara unica",
        })
      ).status,
    ).toBe(201);
    expect(
      (
        await asReception.post("/api/admin/blocks", {
          professionalId: clinic.professional.id,
          fromDate: "2031-03-05",
          toDate: "2031-03-05",
          reason: "motivo reservado raro",
        })
      ).status,
    ).toBe(201);
    expect((await asReception.post("/api/admin/stock/items", { name: "Material Raro Unico", quantity: 4 })).status).toBe(201);
    // Uma resposta de erro tambem passa pelo log (conflito de horario).
    expect((await offsite(asOwner, "2031-03-04", "10:00")).status).toBe(409);

    clock.advance(30_000);
    const invite = await asOwner.post("/api/admin/staff", {
      name: "Nova Pessoa Rara",
      email: "nova.rara@example.com",
      reauthCode: owner.codeAt(clock()),
    });
    expect(invite.status).toBe(201);
    for (const path of ["/api/admin/audit?from=2031-03-01&to=2031-03-31", "/api/admin/finance/entries?month=2031-03", "/api/admin/appointments?from=2031-03-01&to=2031-03-31", "/api/admin/staff"]) {
      expect((await asOwner.get(path)).status, path).toBe(200);
    }
    await settle(app);

    // Fora o instante e a duracao (numeros que mudam a cada rodada), cada campo do log e conferido.
    const entries = lines.map((line) => JSON.parse(line));
    const log = JSON.stringify(entries.map(({ time: _time, durationMs: _duration, ...rest }) => rest));
    const setupToken = new URL(invite.body.data.setupUrl).hash.replace("#convite=", "");
    const forbidden = [
      "Dona Sobrenome", "Recepcao Sobrenome", "Paciente Avulso", "Nova Pessoa",
      "dona.rara", "recepcao.rara", "nova.rara",
      "98877", "988776655", "+5583988776655",
      "987654", "424242", "Categoria Rara", "descricao rara", "motivo reservado", "Material Raro",
      setupToken, invite.body.data.setupUrl, ...owner.recoveryCodes, ...reception.recoveryCodes,
      "127.0.0.1", "::1", "::ffff",
    ];
    expect(setupToken.length).toBeGreaterThan(20);
    for (const value of forbidden) expect(log, value).not.toContain(value);
    expect(log).not.toMatch(/"code":"\d{6}"/);

    // O log existe e traz so metadados: metodo, rota (padrao, sem ids), status e o staffId opaco.
    const requests = entries.filter((entry) => entry.event === "request");
    expect(requests.length).toBeGreaterThanOrEqual(15);
    expect(requests.some((entry) => entry.route === "/api/admin/appointments/:id/approve" && entry.staffId === owner.id)).toBe(true);
    const allowedKeys = new Set(["durationMs", "event", "level", "method", "requestId", "route", "staffId", "status", "time", "userId"]);
    for (const entry of requests) {
      for (const key of Object.keys(entry)) expect(allowedKeys.has(key), `campo ${key} no log da requisicao`).toBe(true);
    }
  });
});
