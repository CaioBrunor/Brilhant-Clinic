import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { DAYS, at } from "../../../test/scheduling.js";
import {
  BASE,
  CANARY,
  builtin,
  createCustomTemplate,
  fillRecord,
  insertAppointment,
  insertGuest,
  setupAnamnesis,
  simpleAnswers,
} from "./anamnesis.testkit.js";

const GHOST = "00000000-0000-4000-8000-000000000000";
const DAY = 24 * 60 * 60 * 1000;

describe("fichas de anamnese (/api/admin/anamnesis/records)", () => {
  let ctx;
  let odonto;
  let appointment;

  beforeEach(async () => {
    ctx = await setupAnamnesis();
    odonto = await builtin("odontologia");
    appointment = await insertAppointment(ctx);
    await prisma.auditLog.deleteMany();
  });

  const create = (overrides = {}, who = ctx.asFiller) =>
    who.post(`${BASE}/records`, {
      appointmentId: appointment.id,
      templateId: odonto.id,
      templateVersion: 1,
      answers: simpleAnswers(JSON.parse(odonto.questions)),
      ...overrides,
    });
  const audits = (action) => prisma.auditLog.findMany({ where: { action }, orderBy: { createdAt: "asc" } });
  const rawRecord = (id) => prisma.anamnesisRecord.findUniqueOrThrow({ where: { id } });

  describe("POST /records", () => {
    it("cria a ficha com a copia das perguntas, cifrada, e audita so ids", async () => {
      const res = await create();

      expect(res.status).toBe(201);
      const { record } = res.body.data;
      expect(record).toMatchObject({
        appointmentId: appointment.id,
        templateId: odonto.id,
        templateTitle: "Odontologia",
        version: 1,
        createdBy: { id: ctx.staff.filler.id, name: "Fabi Preenche" },
        editedAt: null,
        editedBy: null,
        templateVersion: 1,
        appointment: {
          id: appointment.id,
          startsAt: "2030-03-05T12:00:00.000Z",
          service: { name: "Procedimento curto" },
          professional: { name: "Profissional Teste" },
          patient: { name: "Maria Paciente" },
        },
      });
      expect(record.questions).toEqual(JSON.parse(odonto.questions));
      expect(record.answers).toHaveLength(20);
      expect(JSON.stringify(res.body)).not.toMatch(/\+55|guest|@example/);

      const row = await rawRecord(record.id);
      expect(row.contentEnc).toMatch(/^k1\.v1\.[\w-]+\.[\w-]+\.[\w-]+$/);
      expect(row.contentEnc).not.toContain("Odontologia");
      expect(row).toMatchObject({ templateTitle: "Odontologia", version: 1, createdByStaffId: ctx.staff.filler.id, editedByStaffId: null });

      const [audit] = await audits("anamnesis.record_created");
      expect(audit).toMatchObject({ entityId: record.id, actorStaffId: ctx.staff.filler.id });
      expect(JSON.parse(audit.details)).toEqual({ appointmentId: appointment.id, builtinTemplate: true });
    });

    it("a dona tambem preenche; consulta por fora tambem vale; modelo personalizado audita builtinTemplate false", async () => {
      const guest = await insertGuest(ctx);
      const custom = await createCustomTemplate(ctx);
      const res = await fillRecord(ctx, {
        appointmentId: guest.id,
        templateId: custom.id,
        answers: [{ value: false }, null, [2], null],
      });
      expect(res.status).toBe(201);
      expect(res.body.data.record.appointment.patient.name).toBe("Maria Paciente");
      const [audit] = await audits("anamnesis.record_created");
      expect(JSON.parse(audit.details).builtinTemplate).toBe(false);
    });

    it("consulta REALIZADA aceita; pedido, aguardando, recusada, cancelada e FALTA: 409 ANAMNESIS_NOT_ALLOWED", async () => {
      const completed = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "10:00"), status: "COMPLETED" });
      expect((await create({ appointmentId: completed.id })).status).toBe(201);

      for (const [index, status] of ["REQUESTED", "PENDING_APPROVAL", "DECLINED", "CANCELLED", "NO_SHOW"].entries()) {
        const other = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, `1${index + 1}:00`), status });
        const res = await create({ appointmentId: other.id });
        expect(res.status, status).toBe(409);
        expect(res.body.error.code).toBe("ANAMNESIS_NOT_ALLOWED");
      }
    });

    it("consulta anonimizada: 409 ANAMNESIS_NOT_ALLOWED", async () => {
      await prisma.appointment.update({
        where: { id: appointment.id },
        data: { anonymizedAt: new Date("2030-03-01T00:00:00Z"), patientId: null, guestName: null, guestPhone: null },
      });
      const res = await create();
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("ANAMNESIS_NOT_ALLOWED");
    });

    it("uma por modelo em cada consulta; outro modelo na mesma consulta pode", async () => {
      expect((await create()).status).toBe(201);
      const second = await create();
      expect(second.status).toBe(409);
      expect(second.body.error.code).toBe("ANAMNESIS_EXISTS");

      const harmonization = await builtin("harmonizacao-facial");
      const other = await fillRecord(ctx, { appointmentId: appointment.id, templateId: harmonization.id });
      expect(other.status).toBe(201);
    });

    it("duas pessoas criando a mesma ao mesmo tempo: uma 201 e uma 409 ANAMNESIS_EXISTS", async () => {
      const [a, b] = await Promise.all([create({}, ctx.asFiller), create({}, ctx.asOwner)]);
      expect([a.status, b.status].sort()).toEqual([201, 409]);
      expect([a, b].find((res) => res.status === 409).body.error.code).toBe("ANAMNESIS_EXISTS");
      expect(await prisma.anamnesisRecord.count()).toBe(1);
    });

    it("versao do modelo diferente: 409 ANAMNESIS_TEMPLATE_CHANGED", async () => {
      const res = await create({ templateVersion: 5 });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("ANAMNESIS_TEMPLATE_CHANGED");
    });

    it("modelo fora de uso ou inexistente, consulta inexistente: 404", async () => {
      await ctx.asOwner.patch(`${BASE}/templates/${odonto.id}`, { active: false });
      expect((await create()).status).toBe(404);
      expect((await create({ templateId: GHOST })).status).toBe(404);
      expect((await create({ appointmentId: GHOST })).status).toBe(404);
    });

    it("usa SEMPRE as perguntas do banco: um campo 'questions' do cliente e recusado", async () => {
      const res = await create({ questions: [] });
      expect(res.status).toBe(422);
    });

    it("obrigatoria visivel sem resposta: 422 com as POSICOES e sem o texto enviado", async () => {
      const answers = simpleAnswers(JSON.parse(odonto.questions));
      answers[0] = null; // obrigatoria
      answers[19] = CANARY; // opcional, com texto de saude
      answers[2] = null;
      const res = await create({ answers });

      expect(res.status).toBe(422);
      expect(res.body.error.details).toEqual([{ field: "answers.0", message: "Resposta obrigatória." }]);
      expect(JSON.stringify(res.body)).not.toContain(CANARY);
      expect(await prisma.anamnesisRecord.count()).toBe(0);
    });

    it("pergunta escondida preenchida: 422; escondida sem resposta passa; visivel passa a ser obrigatoria", async () => {
      const base = simpleAnswers(JSON.parse(odonto.questions));
      const other = JSON.parse(odonto.questions)[1].options.findIndex((option) => option.label === "Outra");

      const filled = [...base];
      filled[2] = "Texto";
      expect((await create({ answers: filled })).body.error.details.map((d) => d.field)).toEqual(["answers.2"]);

      // Marcou "Outra": a pergunta 3 aparece (opcional) e pode ser respondida.
      const withOther = [...base];
      withOther[1] = [other];
      withOther[2] = "Qual condição";
      expect((await create({ answers: withOther })).status).toBe(201);
    });

    it("opcao exclusiva com outra: 422; quebra de linha so no texto longo; detalhe so com Sim; indice fora: 422", async () => {
      const custom = await createCustomTemplate(ctx);
      const post = (answers) =>
        ctx.asFiller.post(`${BASE}/records`, { appointmentId: appointment.id, templateId: custom.id, templateVersion: 1, answers });
      const fields = (res) => res.body.error.details.map((d) => d.field);

      expect(fields(await post([{ value: false }, null, [0, 2], null]))).toEqual(["answers.2"]);
      expect(fields(await post([{ value: false }, null, [3], null]))).toEqual(["answers.2"]);
      expect(fields(await post([{ value: false, detail: "algo" }, null, null, null]))).toEqual(["answers.0"]);
      expect(fields(await post([{ value: false }, null, null, "linha1\nlinha2"]))).toEqual(["answers.3"]);
      expect(fields(await post([{ value: true }, null, null, null]))).toEqual(["answers.1"]);
      expect(fields(await post([{ value: false }, null]))).toEqual(["answers"]);

      const ok = await post([{ value: true, detail: "  Penicilina " }, "Coceira\r\nvermelhidao", [1], "  "]);
      expect(ok.status).toBe(201);
      expect(ok.body.data.record.answers).toEqual([
        { value: true, detail: "Penicilina" },
        "Coceira\nvermelhidao",
        [1],
        null,
      ]);
    });

    it("caracteres de direcao e largura zero saem das respostas antes de cifrar", async () => {
      const custom = await createCustomTemplate(ctx);
      const res = await ctx.asFiller.post(`${BASE}/records`, {
        appointmentId: appointment.id,
        templateId: custom.id,
        templateVersion: 1,
        answers: [{ value: false }, null, null, "a\u202Eb\u200Bc"],
      });
      expect(res.body.data.record.answers[3]).toBe("abc");
    });

    it("janela da recepcao: consulta fora de 60 dias atras a 180 a frente da 403; a dona nao tem limite", async () => {
      const far = await insertAppointment(ctx, { startsAt: new Date(at(DAYS.tuesday, "09:00").getTime() + 200 * DAY) });
      const past = await insertAppointment(ctx, { startsAt: new Date(at(DAYS.tuesday, "09:00").getTime() - 70 * DAY) });
      for (const target of [far, past]) {
        const denied = await create({ appointmentId: target.id });
        expect(denied.status).toBe(403);
        expect(denied.body.error.code).toBe("FORBIDDEN");
      }
      expect((await create({ appointmentId: far.id }, ctx.asOwner)).status).toBe(201);
    });

    it("sem a permissao fill (so view), 403 mesmo com corpo valido", async () => {
      expect((await create({}, ctx.asViewer)).status).toBe(403);
      expect((await create({}, ctx.asPlain)).status).toBe(403);
      expect(await prisma.anamnesisRecord.count()).toBe(0);
    });

    it("campo a mais ou id invalido: 422", async () => {
      expect((await create({ appointmentId: "x" })).status).toBe(422);
      expect((await create({ createdBy: "x" })).status).toBe(422);
      expect((await create({ templateVersion: "1" })).status).toBe(422);
    });
  });

  describe("GET /records/:id", () => {
    it("devolve o Record completo, grava UMA linha de auditoria com so o id da consulta e nao traz contato", async () => {
      const created = (await create()).body.data.record;
      await prisma.auditLog.deleteMany();

      const res = await ctx.asViewer.get(`${BASE}/records/${created.id}`);

      expect(res.status).toBe(200);
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(res.body.data.record).toEqual(created);
      expect(Object.keys(res.body.data.record.appointment.patient)).toEqual(["name"]);
      expect(JSON.stringify(res.body)).not.toMatch(/\+55|example\.com/);

      const lines = await audits("anamnesis.record_viewed");
      expect(lines).toHaveLength(1);
      expect(lines[0]).toMatchObject({ actorStaffId: ctx.staff.viewer.id, entityId: created.id });
      expect(JSON.parse(lines[0].details)).toEqual({ appointmentId: appointment.id });
      expect(lines[0].details).not.toMatch(/Odontologia|ok/);
    });

    it("cada leitura grava a sua linha", async () => {
      const created = (await create()).body.data.record;
      await prisma.auditLog.deleteMany();
      await ctx.asOwner.get(`${BASE}/records/${created.id}`);
      await ctx.asOwner.get(`${BASE}/records/${created.id}`);
      expect(await audits("anamnesis.record_viewed")).toHaveLength(2);
    });

    it("inexistente: 404 sem auditar; fora da janela da recepcao: 403 sem auditar; a dona le", async () => {
      const far = await insertAppointment(ctx, { startsAt: new Date(at(DAYS.tuesday, "09:00").getTime() + 200 * DAY) });
      const created = (await create({ appointmentId: far.id }, ctx.asOwner)).body.data.record;
      await prisma.auditLog.deleteMany();

      expect((await ctx.asViewer.get(`${BASE}/records/${GHOST}`)).status).toBe(404);
      expect((await ctx.asViewer.get(`${BASE}/records/nao-e-uuid`)).status).toBe(422);
      expect((await ctx.asViewer.get(`${BASE}/records/${created.id}`)).status).toBe(403);
      expect(await audits("anamnesis.record_viewed")).toHaveLength(0);
      expect((await ctx.asOwner.get(`${BASE}/records/${created.id}`)).status).toBe(200);
    });

    it("IDOR: a ficha de OUTRA consulta nao aparece na lista desta e so abre pelo proprio id", async () => {
      const other = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "14:00"), patientId: null });
      await prisma.appointment.update({ where: { id: other.id }, data: { guestName: "Outra Pessoa", guestPhone: "+5583977770000" } });
      const mine = (await create()).body.data.record;
      const theirs = (await create({ appointmentId: other.id })).body.data.record;

      const list = await ctx.asViewer.get(`${BASE}/appointments/${appointment.id}/records`);
      expect(list.body.data.records.map((r) => r.id)).toEqual([mine.id]);
      expect(JSON.stringify(list.body)).not.toContain(theirs.id);
    });

    it("a ficha cifrada nao decifra se for copiada para outra consulta (AAD)", async () => {
      const mine = (await create()).body.data.record;
      const other = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "14:00") });
      const row = await rawRecord(mine.id);
      const copy = await prisma.anamnesisRecord.create({
        data: {
          id: "11111111-1111-4111-8111-111111111111",
          appointmentId: other.id,
          templateId: row.templateId,
          templateTitle: row.templateTitle,
          contentEnc: row.contentEnc,
          createdByStaffId: ctx.staff.filler.id,
        },
      });
      const res = await ctx.asOwner.get(`${BASE}/records/${copy.id}`);
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: { code: "INTERNAL_ERROR", message: "Erro interno. Tente novamente mais tarde." } });
      // A tentativa ja ficou registrada.
      expect(await audits("anamnesis.record_viewed")).toHaveLength(1);
    });
  });

  describe("PUT /records/:id", () => {
    let record;
    beforeEach(async () => {
      record = (await create()).body.data.record;
      await prisma.auditLog.deleteMany();
    });

    const edit = (overrides = {}, who = ctx.asFiller, id = record.id) =>
      who.put(`${BASE}/records/${id}`, { version: 1, answers: record.answers, ...overrides });

    it("edita: soma 1 a versao, grava quem e quando, recifra com o AAD novo e audita", async () => {
      ctx.clock.advance(60_000);
      const answers = [...record.answers];
      answers[19] = "Mais uma informacao";
      const res = await edit({ answers });

      expect(res.status).toBe(200);
      expect(res.body.data.record).toMatchObject({
        id: record.id,
        version: 2,
        editedBy: { id: ctx.staff.filler.id, name: "Fabi Preenche" },
        editedAt: "2030-03-04T12:01:00.000Z",
        createdBy: { id: ctx.staff.filler.id },
      });
      expect(res.body.data.record.answers[19]).toBe("Mais uma informacao");

      const row = await rawRecord(record.id);
      expect(row).toMatchObject({ version: 2, editedByStaffId: ctx.staff.filler.id });
      expect(row.editedAt).toEqual(new Date("2030-03-04T12:01:00Z"));
      const [audit] = await audits("anamnesis.record_updated");
      expect(JSON.parse(audit.details)).toEqual({ appointmentId: appointment.id, version: 2 });

      const read = await ctx.asOwner.get(`${BASE}/records/${record.id}`);
      expect(read.body.data.record.answers[19]).toBe("Mais uma informacao");
      expect(read.body.data.record.version).toBe(2);
    });

    it("versao velha: 409 ANAMNESIS_CHANGED e nada muda", async () => {
      expect((await edit()).status).toBe(200);
      const stale = await edit();
      expect(stale.status).toBe(409);
      expect(stale.body.error.code).toBe("ANAMNESIS_CHANGED");
      expect((await rawRecord(record.id)).version).toBe(2);
    });

    it("duas edicoes paralelas com a mesma versao: uma 200 e uma 409", async () => {
      const [a, b] = await Promise.all([edit(), edit({}, ctx.asOwner)]);
      expect([a.status, b.status].sort()).toEqual([200, 409]);
      expect([a, b].find((res) => res.status === 409).body.error.code).toBe("ANAMNESIS_CHANGED");
      expect((await rawRecord(record.id)).version).toBe(2);
    });

    it("usa as perguntas COPIADAS: editar ou ocultar o modelo depois nao muda a ficha", async () => {
      const custom = await createCustomTemplate(ctx);
      const made = await fillRecord(ctx, { appointmentId: appointment.id, templateId: custom.id, answers: [{ value: false }, null, null, "x"] });
      const id = made.body.data.record.id;
      await ctx.asOwner.put(`${BASE}/templates/${custom.id}`, { title: "Outro", questions: customQuestionsShort(), version: 1 });
      await ctx.asOwner.patch(`${BASE}/templates/${custom.id}`, { active: false });

      const res = await ctx.asFiller.put(`${BASE}/records/${id}`, { version: 1, answers: [{ value: false }, null, null, "novo"] });
      expect(res.status).toBe(200);
      expect(res.body.data.record.questions).toHaveLength(4);
      expect(res.body.data.record.templateTitle).toBe("Modelo da clínica");
      expect(res.body.data.record.templateVersion).toBe(1);
    });

    it("consulta anonimizada: 409 ANAMNESIS_NOT_ALLOWED; qualquer outro estado edita (falta, cancelada)", async () => {
      await prisma.appointment.update({ where: { id: appointment.id }, data: { status: "NO_SHOW" } });
      expect((await edit()).status).toBe(200);
      await prisma.appointment.update({ where: { id: appointment.id }, data: { status: "CANCELLED" } });
      expect((await edit({ version: 2 })).status).toBe(200);

      await prisma.appointment.update({
        where: { id: appointment.id },
        data: { anonymizedAt: new Date("2030-03-01T00:00:00Z"), patientId: null, guestName: null, guestPhone: null },
      });
      const res = await edit({ version: 3 });
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("ANAMNESIS_NOT_ALLOWED");
    });

    it("respostas invalidas: 422 com posicoes e sem o texto; 404; sem fill: 403; janela da recepcao: 403", async () => {
      const bad = [...record.answers];
      bad[0] = null;
      bad[19] = CANARY;
      const res = await edit({ answers: bad });
      expect(res.status).toBe(422);
      expect(res.body.error.details.map((d) => d.field)).toEqual(["answers.0"]);
      expect(JSON.stringify(res.body)).not.toContain(CANARY);

      expect((await edit({}, ctx.asFiller, GHOST)).status).toBe(404);
      expect((await edit({}, ctx.asViewer)).status).toBe(403);
      expect((await edit({ answers: [] })).status).toBe(422);

      const far = await insertAppointment(ctx, { startsAt: new Date(at(DAYS.tuesday, "09:00").getTime() + 200 * DAY) });
      const farRecord = (await create({ appointmentId: far.id }, ctx.asOwner)).body.data.record;
      expect((await edit({}, ctx.asFiller, farRecord.id)).status).toBe(403);
    });

    it("campo a mais (templateId, createdBy) e recusado", async () => {
      expect((await edit({ templateId: odonto.id })).status).toBe(422);
      expect((await edit({ version: 0 })).status).toBe(422);
    });
  });

  describe("GET /appointments/:appointmentId/records", () => {
    it("lista as fichas da consulta so com metadados (sem decifrar) e sem anteriores quando nao ha", async () => {
      const first = (await create()).body.data.record;
      const harmonization = await builtin("harmonizacao-facial");
      const second = (await fillRecord(ctx, { appointmentId: appointment.id, templateId: harmonization.id })).body.data.record;

      const res = await ctx.asViewer.get(`${BASE}/appointments/${appointment.id}/records`);

      expect(res.status).toBe(200);
      expect(res.body.data.previous).toEqual([]);
      const byId = (id) => res.body.data.records.find((record) => record.id === id);
      expect(res.body.data.records).toHaveLength(2);
      expect(byId(first.id)).toEqual({
        id: first.id,
        appointmentId: appointment.id,
        templateId: odonto.id,
        templateTitle: "Odontologia",
        version: 1,
        createdAt: expect.any(String),
        createdBy: { id: ctx.staff.filler.id, name: "Fabi Preenche" },
        editedAt: null,
        editedBy: null,
      });
      expect(byId(second.id)).toMatchObject({ templateTitle: "Harmonização facial", createdBy: { id: ctx.staff.owner.id, name: "Brunna Teste" } });
      expect(res.body.data.records.every((record) => !("answers" in record))).toBe(true);
      // Listas de metadados nao sao auditadas.
      expect(await audits("anamnesis.record_viewed")).toHaveLength(0);
    });

    it("consulta inexistente: 404; fora da janela da recepcao: 403 (a dona ve)", async () => {
      const far = await insertAppointment(ctx, { startsAt: new Date(at(DAYS.tuesday, "09:00").getTime() + 200 * DAY) });
      expect((await ctx.asViewer.get(`${BASE}/appointments/${GHOST}/records`)).status).toBe(404);
      expect((await ctx.asViewer.get(`${BASE}/appointments/${far.id}/records`)).status).toBe(403);
      expect((await ctx.asOwner.get(`${BASE}/appointments/${far.id}/records`)).status).toBe(200);
    });

    describe("fichas anteriores (T11)", () => {
      const previousOf = async (id, who = ctx.asViewer) =>
        (await who.get(`${BASE}/appointments/${id}/records`)).body.data.previous;
      const fillOn = (target) => fillRecord(ctx, { appointmentId: target.id, templateId: odonto.id });

      it("mesma conta (patient_id): traz data, procedimento, titulo e o NOME do paciente daquela consulta", async () => {
        const earlier = await insertAppointment(ctx, { startsAt: at(DAYS.monday, "14:00"), service: ctx.clinic.long });
        const made = (await fillOn(earlier)).body.data.record;

        const previous = await previousOf(appointment.id);
        expect(previous).toEqual([
          {
            id: made.id,
            appointmentId: earlier.id,
            startsAt: "2030-03-04T17:00:00.000Z",
            serviceName: "Procedimento longo",
            patientName: "Maria Paciente",
            templateTitle: "Odontologia",
            createdAt: expect.any(String),
          },
        ]);
      });

      it("mesmo telefone e mesmo nome (acento e maiusculas diferentes, espacos repetidos) juntam; avulso com conta tambem", async () => {
        const guestA = await insertGuest(ctx, { startsAt: at(DAYS.monday, "14:00"), name: "  MARIA   páciente ", phone: "+5583977770000" });
        const guestB = await insertGuest(ctx, { startsAt: at(DAYS.monday, "15:00"), name: "maria PACIENTE", phone: "+5583977770000" });
        await fillOn(guestA);
        await fillOn(guestB);

        const previous = await previousOf(guestA.id, ctx.asOwner);
        expect(previous.map((p) => p.appointmentId)).toEqual([guestB.id]);
      });

      it("mesmo telefone e OUTRO nome fica fora (familia que divide o numero)", async () => {
        const mother = await insertGuest(ctx, { startsAt: at(DAYS.monday, "14:00"), name: "Ana Souza", phone: "+5583977770000" });
        const daughter = await insertGuest(ctx, { startsAt: at(DAYS.monday, "15:00"), name: "Bia Souza", phone: "+5583977770000" });
        await fillOn(mother);

        expect(await previousOf(daughter.id, ctx.asOwner)).toEqual([]);
      });

      it("conta e avulso do mesmo telefone E nome se juntam; outro telefone com o mesmo nome nao", async () => {
        const guest = await insertGuest(ctx, { startsAt: at(DAYS.monday, "14:00"), name: "Maria Paciente", phone: "+5583988081231" });
        const stranger = await insertGuest(ctx, { startsAt: at(DAYS.monday, "15:00"), name: "Maria Paciente", phone: "+5583966660000" });
        await fillOn(guest);
        await fillOn(stranger);

        const previous = await previousOf(appointment.id, ctx.asOwner);
        expect(previous.map((p) => p.appointmentId)).toEqual([guest.id]);
      });

      it("consulta anonimizada nunca entra, nem como origem nem como anterior", async () => {
        const earlier = await insertAppointment(ctx, { startsAt: at(DAYS.monday, "14:00") });
        await fillOn(earlier);
        await prisma.appointment.update({
          where: { id: earlier.id },
          data: { anonymizedAt: new Date("2030-03-01T00:00:00Z") },
        });
        expect(await previousOf(appointment.id)).toEqual([]);
        expect((await ctx.asViewer.get(`${BASE}/appointments/${earlier.id}/records`)).body.data.previous).toEqual([]);
      });

      it("a janela da recepcao vale tambem para as anteriores; a dona ve todas; no maximo 20, da mais nova para a mais antiga", async () => {
        const tooOld = await insertAppointment(ctx, { startsAt: new Date(at(DAYS.tuesday, "09:00").getTime() - 90 * DAY) });
        await fillOn(tooOld);
        const recent = [];
        for (let i = 0; i < 22; i += 1) {
          const earlier = await insertAppointment(ctx, { startsAt: new Date(at(DAYS.monday, "08:00").getTime() - i * DAY) });
          await prisma.anamnesisRecord.create({
            data: {
              id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
              appointmentId: earlier.id,
              templateId: odonto.id,
              templateTitle: "Odontologia",
              contentEnc: "k1.v1.x.y.z",
              createdByStaffId: ctx.staff.owner.id,
            },
          });
          recent.push(earlier.id);
        }

        const forReception = await previousOf(appointment.id);
        expect(forReception).toHaveLength(20);
        expect(forReception.map((p) => p.appointmentId)).toEqual(recent.slice(0, 20));
        expect(forReception.map((p) => p.appointmentId)).not.toContain(tooOld.id);

        const forOwner = await previousOf(appointment.id, ctx.asOwner);
        expect(forOwner).toHaveLength(20);
      });

      it("abrir uma anterior e uma leitura auditada", async () => {
        const earlier = await insertAppointment(ctx, { startsAt: at(DAYS.monday, "14:00") });
        const made = (await fillOn(earlier)).body.data.record;
        await prisma.auditLog.deleteMany();
        expect((await ctx.asViewer.get(`${BASE}/records/${made.id}`)).status).toBe(200);
        expect(await audits("anamnesis.record_viewed")).toHaveLength(1);
      });
    });
  });
});

const customQuestionsShort = () => [
  { label: "Só uma pergunta", type: "TEXTO_CURTO", detailLabel: null, required: false, options: [], showWhen: null },
];
