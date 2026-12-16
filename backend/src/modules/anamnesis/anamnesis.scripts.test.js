import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { env } from "../../config/env.js";
import { prisma } from "../../database/prisma.js";
import { rekeyRecords } from "./anamnesis.maintenance.js";
import { createKeyring, keyringFromEnv } from "./anamnesis.keyring.js";
import * as repository from "./anamnesis.repository.js";
import { BASE, CANARY, DAYS, at, builtin, buildApp, fillRecord, insertAppointment, setupAnamnesis, simpleAnswers } from "./anamnesis.testkit.js";
import { staffApi } from "../../../test/staff.js";

// Roda os scripts de verdade (processo filho), contra o banco de testes (o ambiente do teste ja
// aponta DATABASE_URL para ele e o filho herda; o .env nao e carregado).
const backendDir = new URL("../../..", import.meta.url);
function run(script, args = [], extraEnv = {}) {
  const result = spawnSync(process.execPath, [`scripts/${script}.js`, ...args], {
    cwd: backendDir,
    env: { ...process.env, ...extraEnv },
    encoding: "utf8",
    input: "",
    timeout: 60_000,
  });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

const NEW_KEY = randomBytes(32).toString("base64url");
const ROTATED = { ANAMNESIS_KEY: NEW_KEY, ANAMNESIS_KEY_ID: "k2", ANAMNESIS_PREVIOUS_KEYS: `k1:${env.ANAMNESIS_KEY}` };

describe("scripts da anamnese (processo filho, banco de testes)", () => {
  let ctx;
  let records;

  // Tres fichas, todas na chave k1 (a dos testes), com o canario numa resposta.
  beforeEach(async () => {
    ctx = await setupAnamnesis();
    const odonto = await builtin("odontologia");
    const harmonization = await builtin("harmonizacao-facial");
    const a = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "09:00") });
    const b = await insertAppointment(ctx, { startsAt: at(DAYS.tuesday, "11:00") });
    const answers = simpleAnswers(JSON.parse(odonto.questions));
    answers[19] = CANARY;
    records = [
      (await fillRecord(ctx, { appointmentId: a.id, templateId: odonto.id, answers })).body.data.record,
      (await fillRecord(ctx, { appointmentId: a.id, templateId: harmonization.id })).body.data.record,
      (await fillRecord(ctx, { appointmentId: b.id, templateId: odonto.id })).body.data.record,
    ];
    await prisma.auditLog.deleteMany();
  });

  const rows = () => prisma.anamnesisRecord.findMany({ orderBy: { id: "asc" } });
  const kidsOf = async () => (await rows()).map((row) => row.contentEnc.split(".")[0]);

  describe("admin:anamnesis-rekey", () => {
    it("--check: conta as fichas por kid, confere que decifram e NAO grava nada", async () => {
      const before = await rows();
      const res = run("anamnesis-rekey", ["--check"], ROTATED);

      expect(res.code).toBe(0);
      expect(res.stdout).toContain("Fichas: 3");
      expect(res.stdout).toContain("k1: 3");
      expect(res.stdout).toContain("Ja na chave atual: 0");
      expect(res.stdout).not.toContain("Recifradas");
      expect(await rows()).toEqual(before);
      expect(await prisma.auditLog.count()).toBe(0);
    });

    it("--check com a chave do kid ausente: lista so os ids que nao decifram e sai com erro", () => {
      const res = run("anamnesis-rekey", ["--check"], { ANAMNESIS_KEY: NEW_KEY, ANAMNESIS_KEY_ID: "k2" });
      expect(res.code).toBe(1);
      for (const record of records) expect(res.stdout).toContain(record.id);
      expect(res.stdout).not.toContain(CANARY);
    });

    it("recifra com a chave atual: nao muda versao nem edited_at, grava UMA linha de auditoria e imprime so contagens", async () => {
      const before = await rows();
      const res = run("anamnesis-rekey", [], ROTATED);

      expect(res.code).toBe(0);
      expect(res.stdout).toContain("Recifradas agora: 3");
      expect(res.stdout).not.toContain(CANARY);
      expect(res.stdout).not.toContain(NEW_KEY);
      expect(res.stderr).toBe("");

      expect(await kidsOf()).toEqual(["k2", "k2", "k2"]);
      const after = await rows();
      for (const [index, row] of after.entries()) {
        expect(row.version).toBe(before[index].version);
        expect(row.editedAt).toEqual(before[index].editedAt);
        expect(row.contentEnc).not.toBe(before[index].contentEnc);
      }
      const audits = await prisma.auditLog.findMany({ where: { action: "anamnesis.records_rekeyed" } });
      expect(audits).toHaveLength(1);
      expect(audits[0]).toMatchObject({ entityId: null, actorStaffId: null, entityType: "anamnesis_record" });
      expect(JSON.parse(audits[0].details)).toEqual({ count: 3 });
    });

    it("e idempotente: a segunda rodada nao muda nada nem audita de novo", async () => {
      run("anamnesis-rekey", [], ROTATED);
      const first = await rows();
      const res = run("anamnesis-rekey", [], ROTATED);

      expect(res.code).toBe(0);
      expect(res.stdout).toContain("Recifradas agora: 0");
      expect(res.stdout).toContain("Ja na chave atual: 3");
      expect(await rows()).toEqual(first);
      expect(await prisma.auditLog.count({ where: { action: "anamnesis.records_rekeyed" } })).toBe(1);
    });

    it("depois da troca, a ficha le pela chave nova e o conteudo e o mesmo", async () => {
      run("anamnesis-rekey", [], ROTATED);
      const ring = createKeyring({
        currentKid: "k2",
        keys: new Map([["k2", Buffer.from(NEW_KEY, "base64url")], ["k1", Buffer.from(env.ANAMNESIS_KEY, "base64url")]]),
      });
      const app = buildApp({ clock: ctx.clock, keyring: ring });
      const res = await staffApi(app, ctx.cookies.owner).get(`${BASE}/records/${records[0].id}`);

      expect(res.status).toBe(200);
      expect(res.body.data.record.answers[19]).toBe(CANARY);
      expect(res.body.data.record.version).toBe(1);
    });

    it("a ficha que nao decifra e listada (so o id), as outras sao recifradas, e sai com erro", async () => {
      const [broken] = await rows();
      await prisma.anamnesisRecord.update({ where: { id: broken.id }, data: { contentEnc: broken.contentEnc.replace(/^k1/, "k8") } });
      const res = run("anamnesis-rekey", [], ROTATED);

      expect(res.code).toBe(1);
      expect(res.stdout).toContain(broken.id);
      expect(res.stdout).toContain("Recifradas agora: 2");
      expect(res.stdout).not.toContain(CANARY);
      const kids = await kidsOf();
      expect(kids.filter((kid) => kid === "k8")).toHaveLength(1);
      expect(kids.filter((kid) => kid === "k2")).toHaveLength(2);
    });

    it("sem a chave anterior no ambiente, nada e recifrado e todas as fichas sao listadas", async () => {
      const before = await rows();
      const res = run("anamnesis-rekey", [], { ANAMNESIS_KEY: NEW_KEY, ANAMNESIS_KEY_ID: "k2" });
      expect(res.code).toBe(1);
      expect(await rows()).toEqual(before);
    });

    it("ambiente invalido (chave igual a anterior): recusa sem imprimir a chave", () => {
      const res = run("anamnesis-rekey", ["--check"], { ANAMNESIS_KEY_ID: "x" });
      expect(res.code).not.toBe(0);
      expect(res.stdout + res.stderr).not.toContain(env.ANAMNESIS_KEY);
    });

    it("argumento desconhecido: erro de uso (2)", () => {
      expect(run("anamnesis-rekey", ["--forca"]).code).toBe(2);
    });

    it("troca condicional: se a ficha foi editada no meio, a troca dela e pulada (nao sobrescreve a edicao)", async () => {
      const ring = createKeyring({
        currentKid: "k2",
        keys: new Map([["k2", Buffer.from(NEW_KEY, "base64url")], ["k1", Buffer.from(env.ANAMNESIS_KEY, "base64url")]]),
      });
      // Entre listar e trocar, a primeira ficha e editada pelo painel (o conteudo cifrado muda).
      const racing = {
        ...repository,
        async listRecordsForRekey(db, args) {
          const batch = await repository.listRecordsForRekey(db, args);
          if (batch.length === 0) return batch;
          const edited = keyringFromEnv(env).encrypt("{}", "outro-aad");
          await prisma.anamnesisRecord.update({ where: { id: batch[0].id }, data: { contentEnc: edited } });
          return batch;
        },
      };
      const result = await rekeyRecords({ repository: racing, db: prisma, keyring: ring, now: new Date(), check: false });

      expect(result.skipped).toBe(1);
      expect(result.rekeyed).toBe(2);
      expect(result.failedIds).toEqual([]);
    });
  });

  describe("admin:anamnesis-delete", () => {
    const target = () => records[0];

    it("com --yes: mostra a data e o titulo, apaga SO aquela ficha e grava a auditoria so com ids", async () => {
      const res = run("anamnesis-delete", ["--record", target().id, "--yes"]);

      expect(res.code).toBe(0);
      expect(res.stdout).toContain("Odontologia");
      expect(res.stdout).toContain("2030-03-05");
      expect(res.stdout).not.toContain(CANARY);
      expect(res.stdout).not.toContain("Maria");
      expect(await prisma.anamnesisRecord.findUnique({ where: { id: target().id } })).toBeNull();
      expect(await prisma.anamnesisRecord.count()).toBe(2);
      // A consulta e o modelo continuam.
      expect(await prisma.appointment.findUnique({ where: { id: target().appointmentId } })).not.toBeNull();

      const [audit] = await prisma.auditLog.findMany({ where: { action: "anamnesis.record_deleted" } });
      expect(audit).toMatchObject({ entityType: "anamnesis_record", entityId: target().id, actorStaffId: null });
      expect(JSON.parse(audit.details)).toEqual({ appointmentId: target().appointmentId });
      expect(JSON.stringify(audit)).not.toContain(CANARY);
    });

    it("sem --yes e sem terminal pedindo confirmacao: recusa e nada e apagado", async () => {
      const res = run("anamnesis-delete", ["--record", target().id]);
      expect(res.code).toBe(2);
      expect(await prisma.anamnesisRecord.count()).toBe(3);
      expect(await prisma.auditLog.count({ where: { action: "anamnesis.record_deleted" } })).toBe(0);
    });

    it("ficha inexistente: erro, nada muda; id invalido ou ausente: erro de uso", async () => {
      expect(run("anamnesis-delete", ["--record", "00000000-0000-4000-8000-000000000000", "--yes"]).code).toBe(1);
      expect(run("anamnesis-delete", ["--record", "nao-e-uuid", "--yes"]).code).toBe(2);
      expect(run("anamnesis-delete", ["--yes"]).code).toBe(2);
      expect(await prisma.anamnesisRecord.count()).toBe(3);
    });
  });
});
