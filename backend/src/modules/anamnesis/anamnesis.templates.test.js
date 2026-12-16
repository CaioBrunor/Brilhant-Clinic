import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { BASE, builtin, createCustomTemplate, customQuestions, setupAnamnesis } from "./anamnesis.testkit.js";
import { BUILTIN_TEMPLATES } from "./anamnesis.builtin.js";
import { syncBuiltinTemplates } from "./anamnesis.seed.js";

const GHOST = "00000000-0000-4000-8000-000000000000";

describe("modelos de anamnese (/api/admin/anamnesis/templates)", () => {
  let ctx;

  beforeEach(async () => {
    ctx = await setupAnamnesis();
    await prisma.auditLog.deleteMany();
  });

  const body = (overrides = {}) => ({ title: "Modelo da clínica", questions: customQuestions(), ...overrides });
  const audits = (action) => prisma.auditLog.findMany({ where: { action } });

  describe("seed dos prontos", () => {
    it("grava os dois, em uso e provisorios, na versao 1", async () => {
      const rows = await prisma.anamnesisTemplate.findMany({ orderBy: { builtinKey: "asc" } });
      expect(rows.map((row) => [row.builtinKey, row.title, row.version, row.active, row.reviewedAt])).toEqual([
        ["harmonizacao-facial", "Harmonização facial", 1, true, null],
        ["odontologia", "Odontologia", 1, true, null],
      ]);
      expect(JSON.parse(rows[1].questions)).toHaveLength(20);
      expect(JSON.parse(rows[0].questions)).toHaveLength(18);
    });

    it("rodar duas vezes nao duplica nem muda versao, revisao nem 'em uso'", async () => {
      const odonto = await builtin("odontologia");
      await prisma.anamnesisTemplate.update({
        where: { id: odonto.id },
        data: { reviewedAt: new Date("2030-01-01T00:00:00Z"), active: false },
      });

      expect(await syncBuiltinTemplates(prisma)).toEqual({ created: 0, updated: 0, unchanged: 2 });
      expect(await prisma.anamnesisTemplate.count()).toBe(2);
      const again = await builtin("odontologia");
      expect(again).toMatchObject({ version: 1, active: false });
      expect(again.reviewedAt).not.toBeNull();
    });

    it("texto mudado soma 1 a versao e zera a revisao, sem mexer em 'em uso'", async () => {
      const odonto = await builtin("odontologia");
      await prisma.anamnesisTemplate.update({
        where: { id: odonto.id },
        data: {
          title: "Titulo antigo",
          reviewedAt: new Date("2030-01-01T00:00:00Z"),
          reviewedByStaffId: ctx.staff.owner.id,
          active: false,
        },
      });

      expect(await syncBuiltinTemplates(prisma)).toEqual({ created: 0, updated: 1, unchanged: 1 });
      const after = await builtin("odontologia");
      expect(after).toMatchObject({ title: "Odontologia", version: 2, reviewedAt: null, reviewedByStaffId: null, active: false });
    });

    it("recria um pronto que sumiu", async () => {
      await prisma.anamnesisTemplate.deleteMany({ where: { builtinKey: "odontologia" } });
      expect(await syncBuiltinTemplates(prisma)).toEqual({ created: 1, updated: 0, unchanged: 1 });
      expect(BUILTIN_TEMPLATES).toHaveLength(2);
    });
  });

  describe("GET /templates", () => {
    it("quem so ve recebe os em uso: prontos primeiro, depois por titulo; com o formato do contrato", async () => {
      await createCustomTemplate(ctx, { title: "Zeta" });
      await createCustomTemplate(ctx, { title: "Alfa" });
      const hidden = await createCustomTemplate(ctx, { title: "Oculto" });
      await ctx.asOwner.patch(`${BASE}/templates/${hidden.id}`, { active: false });

      const res = await ctx.asViewer.get(`${BASE}/templates`);

      expect(res.status).toBe(200);
      expect(res.body.data.templates.map((t) => t.title)).toEqual(["Harmonização facial", "Odontologia", "Alfa", "Zeta"]);
      expect(res.body.data.templates[1]).toEqual({
        id: expect.any(String),
        title: "Odontologia",
        builtin: true,
        active: true,
        provisional: true,
        version: 1,
        questionCount: 20,
        updatedAt: expect.any(String),
      });
      expect(res.body.data.templates[2]).toMatchObject({ builtin: false, provisional: false, questionCount: 4 });
      expect(Object.keys(res.body.data.templates[0]).sort()).toEqual(
        ["active", "builtin", "id", "provisional", "questionCount", "title", "updatedAt", "version"],
      );
    });

    it("com anamnesis.templates, todos (inclusive os fora de uso)", async () => {
      const hidden = await createCustomTemplate(ctx, { title: "Oculto" });
      await ctx.asOwner.patch(`${BASE}/templates/${hidden.id}`, { active: false });
      const odonto = await builtin("odontologia");
      await ctx.asOwner.patch(`${BASE}/templates/${odonto.id}`, { active: false });

      const res = await ctx.asOwner.get(`${BASE}/templates`);
      expect(res.body.data.templates.map((t) => [t.title, t.active])).toEqual([
        ["Harmonização facial", true],
        ["Odontologia", false],
        ["Oculto", false],
      ]);
    });
  });

  describe("GET /templates/:id", () => {
    it("devolve as perguntas com condicao e opcoes exclusivas", async () => {
      const odonto = await builtin("odontologia");
      const res = await ctx.asViewer.get(`${BASE}/templates/${odonto.id}`);

      expect(res.status).toBe(200);
      const { template } = res.body.data;
      expect(template).toMatchObject({ id: odonto.id, title: "Odontologia", builtin: true, active: true, provisional: true, reviewedAt: null, version: 1 });
      expect(template.questions).toHaveLength(20);
      expect(template.questions[2].showWhen).toEqual({ optionIndex: 7 });
      expect(template.questions[1].options.at(-1)).toEqual({ label: "Nenhuma", exclusive: true });
    });

    it("fora de uso: 404 para quem nao gerencia, visivel para a proprietaria; inexistente: 404", async () => {
      const odonto = await builtin("odontologia");
      await ctx.asOwner.patch(`${BASE}/templates/${odonto.id}`, { active: false });

      expect((await ctx.asViewer.get(`${BASE}/templates/${odonto.id}`)).status).toBe(404);
      expect((await ctx.asFiller.get(`${BASE}/templates/${odonto.id}`)).status).toBe(404);
      expect((await ctx.asOwner.get(`${BASE}/templates/${odonto.id}`)).status).toBe(200);
      expect((await ctx.asOwner.get(`${BASE}/templates/${GHOST}`)).status).toBe(404);
      expect((await ctx.asOwner.get(`${BASE}/templates/nao-e-uuid`)).status).toBe(422);
    });
  });

  describe("POST /templates", () => {
    it("cria o modelo personalizado (versao 1, em uso, nunca provisorio) e audita so a contagem", async () => {
      const res = await ctx.asOwner.post(`${BASE}/templates`, body());

      expect(res.status).toBe(201);
      expect(res.body.data.template).toMatchObject({
        title: "Modelo da clínica",
        builtin: false,
        active: true,
        provisional: false,
        version: 1,
        reviewedAt: null,
      });
      expect(res.body.data.template.questions).toEqual(customQuestions());
      const [audit] = await audits("anamnesis.template_created");
      expect(audit).toMatchObject({ entityId: res.body.data.template.id, actorStaffId: ctx.staff.owner.id });
      expect(JSON.parse(audit.details)).toEqual({ questions: 4 });
      const saved = await prisma.anamnesisTemplate.findUniqueOrThrow({ where: { id: res.body.data.template.id } });
      expect(saved.createdByStaffId).toBe(ctx.staff.owner.id);
    });

    it("duplicar e criar um novo com o titulo 'Copia de ...' (o painel carrega e reenvia)", async () => {
      const odonto = await builtin("odontologia");
      const loaded = (await ctx.asOwner.get(`${BASE}/templates/${odonto.id}`)).body.data.template;
      const res = await ctx.asOwner.post(`${BASE}/templates`, { title: "Cópia de Odontologia", questions: loaded.questions });

      expect(res.status).toBe(201);
      expect(res.body.data.template.questions).toEqual(loaded.questions);
      expect(res.body.data.template.builtin).toBe(false);
    });

    it("normaliza o texto: direcao e largura zero saem, NFC, pontas aparadas", async () => {
      const questions = customQuestions();
      questions[0].label = "  Tem\u202E alergia\u200B?  ";
      const res = await ctx.asOwner.post(`${BASE}/templates`, body({ title: "  Modelo\u2066 X ", questions }));
      expect(res.status).toBe(201);
      expect(res.body.data.template.title).toBe("Modelo X");
      expect(res.body.data.template.questions[0].label).toBe("Tem alergia?");
    });

    it.each([
      ["titulo vazio", { title: "  " }],
      ["titulo de 81", { title: "T".repeat(81) }],
      ["sem perguntas", { questions: [] }],
      ["41 perguntas", { questions: Array.from({ length: 41 }, () => customQuestions()[3]) }],
      ["campo a mais", { version: 1 }],
      ["tipo desconhecido", { questions: [{ ...customQuestions()[3], type: "OUTRO" }] }],
      ["escolha com uma opcao so", { questions: [{ ...customQuestions()[2], options: [{ label: "A", exclusive: false }] }] }],
      ["condicao na primeira pergunta", { questions: [{ ...customQuestions()[3], showWhen: { answer: true } }] }],
    ])("422: %s", async (_name, overrides) => {
      const res = await ctx.asOwner.post(`${BASE}/templates`, body(overrides));
      expect(res.status).toBe(422);
      expect(await prisma.anamnesisTemplate.count()).toBe(2);
    });

    it("422 acima de 60.000 bytes de JSON, mesmo respeitando cada limite", async () => {
      const long = {
        label: "x".repeat(200),
        type: "ESCOLHA_UNICA",
        detailLabel: null,
        required: false,
        options: Array.from({ length: 15 }, (_, i) => ({ label: `${"y".repeat(78)}${String(i).padStart(2, "0")}`, exclusive: false })),
        showWhen: null,
      };
      const res = await ctx.asOwner.post(`${BASE}/templates`, body({ questions: Array.from({ length: 40 }, () => long) }));
      expect(res.status).toBe(422);
    });

    it("o 422 nunca repete o texto enviado", async () => {
      const questions = customQuestions();
      questions[2].options = [
        { label: "CANARIO-SAUDE-7319", exclusive: false },
        { label: "canario-saude-7319", exclusive: false },
      ];
      const res = await ctx.asOwner.post(`${BASE}/templates`, body({ questions }));
      expect(res.status).toBe(422);
      expect(JSON.stringify(res.body)).not.toMatch(/CANARIO/i);
    });
  });

  describe("PUT /templates/:id", () => {
    it("edita, soma 1 a versao e audita versao e contagem", async () => {
      const created = await createCustomTemplate(ctx);
      const questions = customQuestions().slice(0, 3);
      const res = await ctx.asOwner.put(`${BASE}/templates/${created.id}`, { title: "Novo titulo", questions, version: 1 });

      expect(res.status).toBe(200);
      expect(res.body.data.template).toMatchObject({ title: "Novo titulo", version: 2 });
      expect(res.body.data.template.questions).toHaveLength(3);
      const [audit] = await audits("anamnesis.template_updated");
      expect(JSON.parse(audit.details)).toEqual({ version: 2, questions: 3 });
    });

    it("modelo pronto: 409 ANAMNESIS_TEMPLATE_BUILTIN", async () => {
      const odonto = await builtin("odontologia");
      const res = await ctx.asOwner.put(`${BASE}/templates/${odonto.id}`, { title: "X", questions: customQuestions(), version: 1 });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("ANAMNESIS_TEMPLATE_BUILTIN");
    });

    it("versao diferente: 409 ANAMNESIS_TEMPLATE_CHANGED e nada muda; edicoes paralelas: uma 200, uma 409", async () => {
      const created = await createCustomTemplate(ctx);
      const stale = await ctx.asOwner.put(`${BASE}/templates/${created.id}`, { title: "X", questions: customQuestions(), version: 7 });
      expect(stale.status).toBe(409);
      expect(stale.body.error.code).toBe("ANAMNESIS_TEMPLATE_CHANGED");

      const [a, b] = await Promise.all(
        ["A", "B"].map((title) => ctx.asOwner.put(`${BASE}/templates/${created.id}`, { title, questions: customQuestions(), version: 1 })),
      );
      expect([a.status, b.status].sort()).toEqual([200, 409]);
      expect((await prisma.anamnesisTemplate.findUniqueOrThrow({ where: { id: created.id } })).version).toBe(2);
    });

    it("404 inexistente; 422 invalido; modelo desativado ainda se edita", async () => {
      expect((await ctx.asOwner.put(`${BASE}/templates/${GHOST}`, { title: "X", questions: customQuestions(), version: 1 })).status).toBe(404);
      const created = await createCustomTemplate(ctx);
      expect((await ctx.asOwner.put(`${BASE}/templates/${created.id}`, { title: "", questions: customQuestions(), version: 1 })).status).toBe(422);
      expect((await ctx.asOwner.put(`${BASE}/templates/${created.id}`, { title: "X", questions: customQuestions() })).status).toBe(422);
      await ctx.asOwner.patch(`${BASE}/templates/${created.id}`, { active: false });
      expect((await ctx.asOwner.put(`${BASE}/templates/${created.id}`, { title: "X", questions: customQuestions(), version: 1 })).status).toBe(200);
    });
  });

  describe("PATCH /templates/:id (em uso / oculto)", () => {
    it("oculta e mostra, pronto ou personalizado, e audita so a mudanca real", async () => {
      const odonto = await builtin("odontologia");
      const off = await ctx.asOwner.patch(`${BASE}/templates/${odonto.id}`, { active: false });
      expect(off.status).toBe(200);
      expect(off.body.data.template.active).toBe(false);
      await ctx.asOwner.patch(`${BASE}/templates/${odonto.id}`, { active: false });
      await ctx.asOwner.patch(`${BASE}/templates/${odonto.id}`, { active: true });

      const lines = await audits("anamnesis.template_visibility_changed");
      expect(lines).toHaveLength(2);
      expect(lines.map((line) => JSON.parse(line.details).active).sort()).toEqual([false, true]);
    });

    it("404 e 422 (campo a mais, tipo errado)", async () => {
      const odonto = await builtin("odontologia");
      expect((await ctx.asOwner.patch(`${BASE}/templates/${GHOST}`, { active: false })).status).toBe(404);
      expect((await ctx.asOwner.patch(`${BASE}/templates/${odonto.id}`, { active: "nao" })).status).toBe(422);
      expect((await ctx.asOwner.patch(`${BASE}/templates/${odonto.id}`, { active: false, title: "X" })).status).toBe(422);
      expect((await ctx.asOwner.patch(`${BASE}/templates/${odonto.id}`, {})).status).toBe(422);
    });
  });

  describe("POST /templates/:id/review (Revisei)", () => {
    it("grava quem e quando, deixa de ser provisorio e repetir nao muda nada", async () => {
      const odonto = await builtin("odontologia");
      const res = await ctx.asOwner.post(`${BASE}/templates/${odonto.id}/review`);

      expect(res.status).toBe(200);
      expect(res.body.data.template).toMatchObject({ provisional: false, reviewedAt: "2030-03-04T12:00:00.000Z" });
      const row = await builtin("odontologia");
      expect(row.reviewedByStaffId).toBe(ctx.staff.owner.id);

      ctx.clock.advance(600_000);
      const again = await ctx.asOwner.post(`${BASE}/templates/${odonto.id}/review`);
      expect(again.status).toBe(200);
      expect(again.body.data.template.reviewedAt).toBe("2030-03-04T12:00:00.000Z");
      expect(await audits("anamnesis.template_reviewed")).toHaveLength(1);
    });

    it("modelo personalizado: 422; inexistente: 404; corpo com campo: 422", async () => {
      const custom = await createCustomTemplate(ctx);
      const odonto = await builtin("odontologia");
      expect((await ctx.asOwner.post(`${BASE}/templates/${custom.id}/review`)).status).toBe(422);
      expect((await ctx.asOwner.post(`${BASE}/templates/${GHOST}/review`)).status).toBe(404);
      expect((await ctx.asOwner.post(`${BASE}/templates/${odonto.id}/review`, { reviewed: true })).status).toBe(422);
    });
  });

  describe("permissoes", () => {
    it("so a proprietaria (anamnesis.templates) cria, edita, oculta e revisa; quem so ve ou preenche, 403", async () => {
      const odonto = await builtin("odontologia");
      const calls = [
        (who) => who.post(`${BASE}/templates`, body()),
        (who) => who.put(`${BASE}/templates/${odonto.id}`, { ...body(), version: 1 }),
        (who) => who.patch(`${BASE}/templates/${odonto.id}`, { active: false }),
        (who) => who.post(`${BASE}/templates/${odonto.id}/review`),
      ];
      for (const call of calls) {
        for (const who of [ctx.asViewer, ctx.asFiller, ctx.asPlain]) {
          const res = await call(who);
          expect(res.status).toBe(403);
          expect(res.body.error.code).toBe("FORBIDDEN");
        }
        expect((await call(ctx.anonymous)).status).toBe(401);
      }
      expect(await prisma.anamnesisTemplate.count()).toBe(2);
    });
  });
});
