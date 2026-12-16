import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { createLogger } from "../../utils/logger.js";
import { ORIGIN } from "../../../test/helpers.js";
import { ADMIN_ORIGIN } from "../../../test/staff.js";
import { recordAudit } from "../audit/audit.service.js";
import { createKeyCheck } from "./anamnesis.keycheck.js";
import { createKeyring, keyringFromEnv } from "./anamnesis.keyring.js";
import { BASE, CANARY, DAYS, at, buildApp, builtin, customQuestions, fillRecord, insertAppointment, setupAnamnesis, simpleAnswers } from "./anamnesis.testkit.js";
import { randomBytes } from "node:crypto";

// A auditoria passa direto para a original; os testes de falha a derrubam so numa chamada.
vi.mock("../audit/audit.service.js", async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, recordAudit: vi.fn(original.recordAudit) };
});

const withCookie = (ctx, who) => ({ Cookie: ctx.cookies[who] });
const lines = (sink) => sink.map((line) => JSON.parse(line));

describe("anamnese: seguranca", () => {
  let ctx;
  let logSink;
  let decrypt;

  beforeEach(async () => {
    logSink = [];
    const real = keyringFromEnv(env);
    decrypt = vi.fn(real.decrypt);
    ctx = await setupAnamnesis({
      logger: createLogger((line) => logSink.push(line)),
      keyring: { ...real, decrypt },
    });
    await prisma.auditLog.deleteMany();
  });

  describe("Sec-Fetch-Site estrito nos GET (a leitura grava auditoria)", () => {
    it.each(["same-site", "cross-site", "none"])("Sec-Fetch-Site: %s num GET: 403 FORBIDDEN_ORIGIN, sem ler nem auditar", async (site) => {
      const appointment = await insertAppointment(ctx);
      const made = (await fillRecord(ctx, { appointmentId: appointment.id, templateId: (await builtin("odontologia")).id })).body.data.record;
      await prisma.auditLog.deleteMany();

      for (const path of [`/records/${made.id}`, "/templates", `/appointments/${appointment.id}/records`]) {
        const res = await request(ctx.app).get(`${BASE}${path}`).set(withCookie(ctx, "owner")).set("Sec-Fetch-Site", site);
        expect(res.status, path).toBe(403);
        expect(res.body.error.code).toBe("FORBIDDEN_ORIGIN");
      }
      expect(await prisma.auditLog.count()).toBe(0);
    });

    it("same-origin e sem o cabecalho passam", async () => {
      const same = await request(ctx.app).get(`${BASE}/templates`).set(withCookie(ctx, "owner")).set("Sec-Fetch-Site", "same-origin");
      expect(same.status).toBe(200);
      const without = await request(ctx.app).get(`${BASE}/templates`).set(withCookie(ctx, "owner"));
      expect(without.status).toBe(200);
    });

    it("o Sec-Fetch-Site vale antes da sessao: nem anonimo chega a ler", async () => {
      const res = await request(ctx.app).get(`${BASE}/templates`).set("Sec-Fetch-Site", "same-site");
      expect(res.status).toBe(403);
    });

    it("escrita sem Origin do painel, ou com o do SITE, e recusada (CSRF)", async () => {
      const body = { title: "X", questions: customQuestions() };
      const noOrigin = await request(ctx.app).post(`${BASE}/templates`).set(withCookie(ctx, "owner")).send(body);
      expect(noOrigin.status).toBe(403);
      const site = await request(ctx.app).post(`${BASE}/templates`).set(withCookie(ctx, "owner")).set("Origin", ORIGIN).send(body);
      expect(site.status).toBe(403);
      const panel = await request(ctx.app).post(`${BASE}/templates`).set(withCookie(ctx, "owner")).set("Origin", ADMIN_ORIGIN).send(body);
      expect(panel.status).toBe(201);
    });

    it("escrita fora de JSON: 415, sem tocar no corpo", async () => {
      const res = await request(ctx.app)
        .post(`${BASE}/templates`)
        .set(withCookie(ctx, "owner"))
        .set("Origin", ADMIN_ORIGIN)
        .set("Content-Type", "text/plain")
        .send("x".repeat(500));
      expect(res.status).toBe(415);
    });
  });

  describe("corpo maior (128 kB) so aqui e so depois da sessao", () => {
    const padded = (kb, extra = {}) => ({ title: "T", questions: customQuestions(), pad: "x".repeat(kb * 1024), ...extra });
    const post = (who, body, headers = {}) =>
      request(ctx.app).post(`${BASE}/templates`).set(who ? withCookie(ctx, who) : {}).set("Origin", ADMIN_ORIGIN).set(headers).send(body);

    it("100 kB chega a validacao na anamnese (422, nao 413) e da 413 no resto do painel", async () => {
      const here = await post("owner", padded(100));
      expect(here.status).toBe(422);

      const elsewhere = await request(ctx.app)
        .post("/api/admin/stock/items")
        .set(withCookie(ctx, "owner"))
        .set("Origin", ADMIN_ORIGIN)
        .send({ name: "x", pad: "x".repeat(100 * 1024) });
      expect(elsewhere.status).toBe(413);
      expect(elsewhere.body.error.code).toBe("PAYLOAD_TOO_LARGE");
    });

    it("acima de 128 kB, 413 com sessao e permissao", async () => {
      const res = await post("owner", padded(200));
      expect(res.status).toBe(413);
      expect(res.body.error.code).toBe("PAYLOAD_TOO_LARGE");
    });

    it("sem sessao: 401 sem ler o corpo (200 kB nao vira 413)", async () => {
      const res = await post(null, padded(200));
      expect(res.status).toBe(401);
    });

    it("sem permissao: 403 sem ler o corpo (200 kB nao vira 413)", async () => {
      for (const who of ["plain", "viewer", "filler"]) {
        expect((await post(who, padded(200))).status, who).toBe(403);
      }
    });

    it("sem cota de escrita: 429 sem ler o corpo", async () => {
      const limited = await setupAnamnesis({ limits: { adminWrite: { limit: 1 } } });
      const send = (body) =>
        request(limited.app).post(`${BASE}/templates`).set({ Cookie: limited.cookies.owner }).set("Origin", ADMIN_ORIGIN).send(body);
      expect((await send({ title: "T", questions: customQuestions() })).status).toBe(201);
      const res = await send(padded(200));
      expect(res.status).toBe(429);
      expect(res.headers["retry-after"]).toBeDefined();
    });

    it("JSON malformado: 400 INVALID_JSON, sem eco do corpo", async () => {
      const res = await request(ctx.app)
        .post(`${BASE}/templates`)
        .set(withCookie(ctx, "owner"))
        .set("Origin", ADMIN_ORIGIN)
        .set("Content-Type", "application/json")
        .send(`{"title": "${CANARY}`);
      expect(res.status).toBe(400);
      expect(JSON.stringify(res.body)).not.toContain(CANARY);
    });
  });

  describe("limitador de leitura (anamnesisRead: por pessoa, so em GET /records/:id)", () => {
    it("a 3a leitura na hora, com limite 2, da 429 com Retry-After; outra pessoa nao e afetada; a lista e o resto seguem", async () => {
      const limited = await setupAnamnesis({ limits: { anamnesisRead: { limit: 2 } } });
      const appointment = await insertAppointment(limited);
      const made = (await fillRecord(limited, { appointmentId: appointment.id, templateId: (await builtin("odontologia")).id })).body.data.record;

      expect((await limited.asOwner.get(`${BASE}/records/${made.id}`)).status).toBe(200);
      expect((await limited.asOwner.get(`${BASE}/records/${made.id}`)).status).toBe(200);
      const third = await limited.asOwner.get(`${BASE}/records/${made.id}`);
      expect(third.status).toBe(429);
      expect(third.headers["retry-after"]).toBeDefined();
      expect(third.body.error.code).toBe("TOO_MANY_REQUESTS");
      expect(JSON.stringify(third.body)).not.toContain("answers");

      // Chave = pessoa (nao o IP, que a recepcao divide): a outra pessoa le.
      expect((await limited.asViewer.get(`${BASE}/records/${made.id}`)).status).toBe(200);
      // So a leitura do conteudo conta.
      expect((await limited.asOwner.get(`${BASE}/appointments/${appointment.id}/records`)).status).toBe(200);
      expect((await limited.asOwner.get(`${BASE}/templates`)).status).toBe(200);
      // A recusa por 429 nao gerou linha de auditoria extra.
      expect(await prisma.auditLog.count({ where: { action: "anamnesis.record_viewed" } })).toBe(3);
    });

    it("o limite padrao e de 60 leituras por hora por pessoa", async () => {
      const { DEFAULT_LIMITS } = await import("../../middlewares/rateLimiters.js");
      expect(DEFAULT_LIMITS.anamnesisRead).toEqual({ windowMs: 3_600_000, limit: 60 });
      expect(DEFAULT_LIMITS.anamnesisList.limit).toBeGreaterThan(60);
    });
  });

  describe("ler, auditar, confirmar, decifrar", () => {
    let record;
    beforeEach(async () => {
      const appointment = await insertAppointment(ctx);
      record = (await fillRecord(ctx, { appointmentId: appointment.id, templateId: (await builtin("odontologia")).id })).body.data.record;
      await prisma.auditLog.deleteMany();
      decrypt.mockClear();
    });

    it("com a auditoria falhando: 500 sem conteudo e SEM decifrar", async () => {
      recordAudit.mockRejectedValueOnce(new Error(`falha ${CANARY}`));
      const res = await ctx.asOwner.get(`${BASE}/records/${record.id}`);

      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: { code: "INTERNAL_ERROR", message: "Erro interno. Tente novamente mais tarde." } });
      expect(decrypt).not.toHaveBeenCalled();
      expect(await prisma.auditLog.count()).toBe(0);
    });

    it("a decifracao falhando DEPOIS do registro: 500 sem conteudo e a linha de auditoria gravada", async () => {
      decrypt.mockImplementationOnce(() => {
        throw new Error(`falha ${CANARY}`);
      });
      const res = await ctx.asOwner.get(`${BASE}/records/${record.id}`);

      expect(res.status).toBe(500);
      expect(JSON.stringify(res.body)).not.toContain("Odontologia");
      expect(await prisma.auditLog.count({ where: { action: "anamnesis.record_viewed" } })).toBe(1);
    });

    it("o conteudo so e decifrado depois do commit da auditoria (a linha ja existe quando decifra)", async () => {
      let auditedWhenDecrypting = null;
      decrypt.mockImplementationOnce((...args) => {
        auditedWhenDecrypting = prisma.auditLog.count({ where: { action: "anamnesis.record_viewed" } });
        return keyringFromEnv(env).decrypt(...args);
      });
      const res = await ctx.asOwner.get(`${BASE}/records/${record.id}`);
      expect(res.status).toBe(200);
      expect(await auditedWhenDecrypting).toBe(1);
    });

    it("a gravacao da ficha falhando na auditoria desfaz a ficha (mesma transacao)", async () => {
      const other = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "14:00") });
      recordAudit.mockRejectedValueOnce(new Error("falha"));
      const res = await fillRecord(ctx, { appointmentId: other.id, templateId: (await builtin("odontologia")).id });
      expect(res.status).toBe(500);
      expect(await prisma.anamnesisRecord.count({ where: { appointmentId: other.id } })).toBe(0);
    });
  });

  describe("nada de conteudo no banco em claro, no log, na auditoria nem no 422", () => {
    it("canario de saude: so cifrado no banco; fora de log e auditoria no sucesso, no 422 e no 500", async () => {
      const appointment = await insertAppointment(ctx);
      const template = await builtin("odontologia");
      const answers = simpleAnswers(JSON.parse(template.questions));
      answers[19] = CANARY; // texto longo livre
      answers[0] = { value: true, detail: CANARY };

      const created = await ctx.asOwner.post(`${BASE}/records`, { appointmentId: appointment.id, templateId: template.id, templateVersion: 1, answers });
      expect(created.status).toBe(201);
      const id = created.body.data.record.id;

      // Atualizacao com o canario
      const edit = await ctx.asOwner.put(`${BASE}/records/${id}`, { version: 1, answers });
      expect(edit.status).toBe(200);
      expect((await ctx.asOwner.get(`${BASE}/records/${id}`)).body.data.record.answers[19]).toBe(CANARY);

      // 422 com o canario numa resposta e obrigatoria faltando
      const invalid = [...answers];
      invalid[3] = null;
      const bad = await ctx.asOwner.put(`${BASE}/records/${id}`, { version: 2, answers: invalid });
      expect(bad.status).toBe(422);
      expect(JSON.stringify(bad.body)).not.toContain(CANARY);

      // 500 (decifracao falha)
      decrypt.mockImplementationOnce(() => {
        throw new Error(`erro com ${CANARY}`);
      });
      const broken = await ctx.asOwner.get(`${BASE}/records/${id}`);
      expect(broken.status).toBe(500);
      expect(JSON.stringify(broken.body)).not.toContain(CANARY);

      // Banco: nenhuma coluna da ficha tem o canario nem a pergunta em claro.
      const dump = JSON.stringify(await prisma.anamnesisRecord.findMany());
      expect(dump).not.toContain(CANARY);
      expect(dump).not.toContain("tratamento médico");
      expect(dump).not.toContain("Está em");
      // Auditoria
      expect(JSON.stringify(await prisma.auditLog.findMany())).not.toContain(CANARY);
      // Log: nenhuma linha traz o canario, enunciado ou titulo.
      const text = logSink.join("\n");
      expect(text).not.toContain(CANARY);
      expect(text).not.toContain("tratamento médico");
      expect(text).toContain("unhandled_error");
    });

    it("toda resposta da anamnese sai com Cache-Control: no-store (sucesso, 403, 404 e 422)", async () => {
      const responses = [
        await ctx.asOwner.get(`${BASE}/templates`),
        await ctx.asPlain.get(`${BASE}/templates`),
        await ctx.asOwner.get(`${BASE}/templates/00000000-0000-4000-8000-000000000000`),
        await ctx.asOwner.post(`${BASE}/templates`, { title: "" }),
        await ctx.asOwner.get(`${BASE}/inexistente`),
        await ctx.anonymous.get(`${BASE}/templates`),
      ];
      expect(responses.map((res) => res.status)).toEqual([200, 403, 404, 422, 404, 401]);
      for (const res of responses) expect(res.headers["cache-control"]).toBe("no-store");
    });
  });

  describe("verificacao das chaves (503 ANAMNESIS_UNAVAILABLE)", () => {
    const rewriteKid = (from, to) =>
      prisma.$executeRaw`UPDATE anamnesis_records SET content_enc = CONCAT(${to}, SUBSTRING(content_enc, ${from.length + 1}))`;

    async function withRecord() {
      const appointment = await insertAppointment(ctx);
      await fillRecord(ctx, { appointmentId: appointment.id, templateId: (await builtin("odontologia")).id });
    }
    const freshApp = (keyring) => buildApp({ clock: ctx.clock, keyring, logger: createLogger((line) => logSink.push(line)) });

    it("ficha de um kid sem chave no ambiente: todas as rotas da anamnese 503 e o resto do painel funciona", async () => {
      await withRecord();
      await rewriteKid("k1", "k9");
      logSink.length = 0;
      const app = freshApp(keyringFromEnv(env));
      const cookie = { Cookie: ctx.cookies.owner };

      for (const call of [
        request(app).get(`${BASE}/templates`).set(cookie),
        request(app).get(`${BASE}/appointments/00000000-0000-4000-8000-000000000000/records`).set(cookie),
        request(app).post(`${BASE}/templates`).set(cookie).set("Origin", ADMIN_ORIGIN).send({ title: "X", questions: customQuestions() }),
      ]) {
        const res = await call;
        expect(res.status).toBe(503);
        expect(res.body.error.code).toBe("ANAMNESIS_UNAVAILABLE");
      }
      // O resto do painel nao e afetado.
      expect((await request(app).get("/api/admin/auth/me").set(cookie)).status).toBe(200);
      expect((await request(app).get("/api/admin/appointments/pending").set(cookie)).status).toBe(200);
      // Sem sessao ou sem permissao, a resposta continua 401 e 403 (nunca revela o estado das chaves).
      expect((await request(app).get(`${BASE}/templates`)).status).toBe(401);
      expect((await request(app).get(`${BASE}/templates`).set({ Cookie: ctx.cookies.plain })).status).toBe(403);

      const failed = lines(logSink).filter((line) => line.event === "anamnesis_key_check_failed");
      expect(failed).toHaveLength(1);
      expect(failed[0]).toMatchObject({ kid: "k9", errorName: "AnamnesisKeyError" });
      expect(Object.keys(failed[0]).sort()).toEqual(["errorName", "event", "kid", "level", "time"]);
    });

    it("chave errada para o kid gravado: 503 e o log traz so o kid e o nome do erro", async () => {
      await withRecord();
      logSink.length = 0;
      const other = createKeyring({ currentKid: "k1", keys: new Map([["k1", randomBytes(32)]]) });
      const app = freshApp(other);

      const res = await request(app).get(`${BASE}/templates`).set({ Cookie: ctx.cookies.owner });
      expect(res.status).toBe(503);
      const failed = lines(logSink).find((line) => line.event === "anamnesis_key_check_failed");
      expect(failed.kid).toBe("k1");
      expect(typeof failed.errorName).toBe("string");
    });

    it("kid conhecido so pelas chaves anteriores: saudavel (a troca de chave em andamento)", async () => {
      await withRecord();
      const ring = createKeyring({
        currentKid: "k2",
        keys: new Map([["k2", randomBytes(32)], ["k1", Buffer.from(env.ANAMNESIS_KEY, "base64url")]]),
      });
      const res = await request(freshApp(ring)).get(`${BASE}/templates`).set({ Cookie: ctx.cookies.owner });
      expect(res.status).toBe(200);
    });

    it("sem nenhuma ficha no banco nao ha o que verificar: saudavel", async () => {
      const res = await request(freshApp(keyringFromEnv(env))).get(`${BASE}/templates`).set({ Cookie: ctx.cookies.owner });
      expect(res.status).toBe(200);
    });

    it("amostra uma ficha por kid (um kid bom nao esconde um ruim)", async () => {
      const appointment = await insertAppointment(ctx);
      const second = await insertAppointment(ctx, { startsAt: new Date(appointment.startsAt.getTime() + 86_400_000) });
      const odonto = await builtin("odontologia");
      const harmonization = await builtin("harmonizacao-facial");
      await fillRecord(ctx, { appointmentId: appointment.id, templateId: odonto.id });
      await fillRecord(ctx, { appointmentId: second.id, templateId: harmonization.id });
      const rows = await prisma.anamnesisRecord.findMany({ orderBy: { id: "asc" } });
      await prisma.anamnesisRecord.update({ where: { id: rows[0].id }, data: { contentEnc: rows[0].contentEnc.replace(/^k1/, "k7") } });

      const res = await request(freshApp(keyringFromEnv(env))).get(`${BASE}/templates`).set({ Cookie: ctx.cookies.owner });
      expect(res.status).toBe(503);
    });
  });

  describe("createKeyCheck (unidade)", () => {
    const silent = { error() {}, info() {} };
    const ring = createKeyring({ currentKid: "k1", keys: new Map([["k1", randomBytes(32)]]) });

    it("guarda o resultado depois de uma verificacao que chegou ao banco", async () => {
      const loadSamples = vi.fn(async () => []);
      const check = createKeyCheck({ keyring: ring, loadSamples, logger: silent });
      expect(await check.ready()).toBe(true);
      expect(await check.ready()).toBe(true);
      expect(loadSamples).toHaveBeenCalledTimes(1);
    });

    it("se o proprio banco falha, nada e guardado: a proxima chamada tenta de novo", async () => {
      const loadSamples = vi.fn().mockRejectedValueOnce(new Error("banco fora")).mockResolvedValue([]);
      const check = createKeyCheck({ keyring: ring, loadSamples, logger: silent });
      await expect(check.ready()).rejects.toThrow();
      expect(await check.ready()).toBe(true);
      expect(loadSamples).toHaveBeenCalledTimes(2);
    });
  });
});
