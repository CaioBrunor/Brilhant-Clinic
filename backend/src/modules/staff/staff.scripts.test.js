import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { resetDb } from "../../../test/helpers.js";
import { seedStaff } from "../../../test/staff.js";

// Roda os scripts de verdade (processo filho), SEMPRE contra o banco de testes: o ambiente do
// teste ja aponta DATABASE_URL e AUDIT_RETENTION_DATABASE_URL para ele (test/setup.js) e o filho
// herda. O .env nao e carregado (nao ha --env-file aqui).
const backendDir = new URL("../../..", import.meta.url);

function run(script, args = []) {
  const result = spawnSync(process.execPath, [`scripts/${script}.js`, ...args], {
    cwd: backendDir,
    env: process.env,
    encoding: "utf8",
    input: "",
    timeout: 60_000,
  });
  return { code: result.status, stdout: result.stdout, stderr: result.stderr };
}

const LINK = /http:\/\/localhost:5174\/primeiro-acesso#convite=[A-Za-z0-9_-]{43}/;

describe("scripts do painel (processo filho, banco de testes)", () => {
  beforeEach(resetDb);

  describe("admin:create-owner", () => {
    const base = ["--name", "Brunna Ficticia", "--email", "brunna.ficticia@example.com"];

    it("com --yes e --print-link cria a proprietaria e imprime o link UMA vez, montado de ADMIN_ORIGIN", () => {
      const res = run("create-owner", [...base, "--yes", "--print-link"]);

      expect(res.code).toBe(0);
      expect(res.stdout).toMatch(LINK);
      expect(res.stdout.match(/convite=/g)).toHaveLength(1);
      expect(res.stderr).toBe("");
    });

    it("grava a conta sem senha e sem segundo fator, o convite so como hash e a auditoria", async () => {
      const res = run("create-owner", [...base, "--yes", "--print-link"]);
      const token = res.stdout.match(/convite=([A-Za-z0-9_-]{43})/)[1];

      const staff = await prisma.staffUser.findFirstOrThrow();
      expect(staff).toMatchObject({
        name: "Brunna Ficticia",
        email: "brunna.ficticia@example.com",
        role: "OWNER",
        isOwner: true,
        passwordHash: null,
        totpSecretEnc: null,
      });
      const invite = await prisma.staffSetupToken.findFirstOrThrow();
      expect(JSON.stringify(invite)).not.toContain(token);
      expect(await prisma.auditLog.count({ where: { action: "staff.owner_created" } })).toBe(1);
    });

    it("sem terminal e sem --print-link, recusa ANTES de criar qualquer coisa (o link se perderia)", async () => {
      const res = run("create-owner", [...base, "--yes"]);

      expect(res.code).toBe(2);
      expect(res.stderr).toContain("--print-link");
      expect(res.stdout).not.toMatch(/convite=/);
      expect(await prisma.staffUser.count()).toBe(0);
    });

    it("sem terminal e sem --yes, nao ha como confirmar: recusa e nao cria nada", async () => {
      const res = run("create-owner", [...base, "--print-link"]);

      expect(res.code).toBe(2);
      expect(res.stderr).toContain("--yes");
      expect(await prisma.staffUser.count()).toBe(0);
    });

    it("recusa uma segunda proprietaria", async () => {
      expect(run("create-owner", [...base, "--yes", "--print-link"]).code).toBe(0);
      const second = run("create-owner", ["--name", "Outra", "--email", "outra@example.com", "--yes", "--print-link"]);

      expect(second.code).toBe(1);
      expect(second.stderr).toMatch(/propriet/i);
      expect(second.stdout).not.toMatch(/convite=/);
      expect(await prisma.staffUser.count()).toBe(1);
    });

    it("faltando argumento, argumento desconhecido ou e-mail invalido: erro e nada criado", async () => {
      expect(run("create-owner", ["--name", "So Nome", "--yes", "--print-link"]).code).toBe(2);
      expect(run("create-owner", [...base, "--yes", "--print-link", "--role", "OWNER"]).code).toBe(2);
      const invalid = run("create-owner", ["--name", "X", "--email", "nao-e-email", "--yes", "--print-link"]);
      expect(invalid.code).toBe(1);
      expect(await prisma.staffUser.count()).toBe(0);
    });

    it("so mostra o nome do banco, nunca a URL, o usuario ou a senha", () => {
      const res = run("create-owner", [...base, "--yes", "--print-link"]);
      expect(res.stdout).toMatch(/Banco: \w+_test/);
      expect(res.stdout + res.stderr).not.toContain("mysql://");
      expect(res.stdout + res.stderr).not.toContain(new URL(process.env.DATABASE_URL).password);
    });
  });

  describe("admin:reset-access", () => {
    it("NAO age sem confirmacao (sem --yes e sem terminal)", async () => {
      const staff = await seedStaff();
      const res = run("reset-access", ["--email", staff.email, "--print-link"]);

      expect(res.code).toBe(2);
      const row = await prisma.staffUser.findUniqueOrThrow({ where: { id: staff.id } });
      expect(row.passwordHash).not.toBeNull();
      expect(row.totpSecretEnc).not.toBeNull();
      expect(await prisma.staffRecoveryCode.count()).toBe(10);
    });

    it("mostra nome e perfil da conta, redefine e imprime um link novo", async () => {
      const staff = await seedStaff({ name: "Carla Ficticia", role: "RECEPTION" });
      const res = run("reset-access", ["--email", staff.email, "--yes", "--print-link"]);

      expect(res.code).toBe(0);
      expect(res.stdout).toContain("Carla Ficticia");
      expect(res.stdout).toContain("recepcao");
      expect(res.stdout).toMatch(LINK);

      const row = await prisma.staffUser.findUniqueOrThrow({ where: { id: staff.id } });
      expect(row).toMatchObject({ passwordHash: null, totpSecretEnc: null, totpEnabledAt: null });
      expect(await prisma.staffRecoveryCode.count()).toBe(0);
      expect(await prisma.staffSetupToken.count({ where: { staffUserId: staff.id } })).toBe(1);
    });

    it("sem terminal e sem --print-link, recusa antes de alterar a conta", async () => {
      const staff = await seedStaff();
      const res = run("reset-access", ["--email", staff.email, "--yes"]);

      expect(res.code).toBe(2);
      expect((await prisma.staffUser.findUniqueOrThrow({ where: { id: staff.id } })).passwordHash).not.toBeNull();
    });

    it("e-mail sem conta: erro, sem alterar nada", async () => {
      const res = run("reset-access", ["--email", "ninguem@example.com", "--yes", "--print-link"]);
      expect(res.code).toBe(1);
      expect(res.stderr).toMatch(/Nenhuma conta/);
    });
  });

  describe("admin:audit-retention", () => {
    it("apaga so a auditoria vencida (mais de 12 meses) e informa quantas", async () => {
      const staff = await seedStaff();
      const base = { action: "staff.password_changed", entityType: "staff_user", actorStaffId: staff.id };
      const year = 365 * 24 * 60 * 60 * 1000;
      await prisma.auditLog.createMany({
        data: [
          { id: randomUUID(), ...base, createdAt: new Date(Date.now() - 2 * year) },
          { id: randomUUID(), ...base, createdAt: new Date(Date.now() - 13 * 31 * 24 * 60 * 60 * 1000) },
          { id: randomUUID(), ...base, createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) },
          { id: randomUUID(), ...base, createdAt: new Date() },
        ],
      });

      const res = run("audit-retention");

      expect(res.code).toBe(0);
      expect(res.stdout).toContain("2 registro");
      expect(await prisma.auditLog.count()).toBe(2);
    });

    it("sem AUDIT_RETENTION_DATABASE_URL, recusa (nao usa a conexao da aplicacao)", () => {
      const env = { ...process.env };
      delete env.AUDIT_RETENTION_DATABASE_URL;
      const result = spawnSync(process.execPath, ["scripts/audit-retention.js"], {
        cwd: backendDir,
        env,
        encoding: "utf8",
        input: "",
      });
      expect(result.status).toBe(2);
      expect(result.stderr).toContain("AUDIT_RETENTION_DATABASE_URL");
    });
  });
});
