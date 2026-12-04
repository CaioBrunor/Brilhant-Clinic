import { randomUUID } from "node:crypto";
import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "./prisma.js";

// O MariaDB do XAMPP vem sem modo estrito (corta texto longo e grava -1 como 0 em silencio); o
// MySQL 8 de producao da erro. A conexao liga o modo estrito na sessao para o desenvolvimento e
// os testes se comportarem como a producao (src/database/connection.js).
describe("modo estrito do banco (sessao)", () => {
  afterAll(() => prisma.auditLog.deleteMany({ where: { entityType: "strict-test" } }));

  it("recusa texto maior que a coluna, em vez de cortar em silencio", async () => {
    await expect(
      prisma.$executeRaw`
        INSERT INTO audit_logs (id, action, entity_type, created_at)
        VALUES (${randomUUID()}, ${"a".repeat(80)}, 'strict-test', NOW(3))`,
    ).rejects.toThrow();
  });

  it("recusa numero fora da faixa da coluna, em vez de trocar pelo limite", async () => {
    const hash = "9".repeat(64);
    await expect(
      prisma.$executeRaw`
        INSERT INTO login_attempts (identifier_hash, failures, window_started_at, updated_at)
        VALUES (${hash}, 99999999999, NOW(3), NOW(3))`,
    ).rejects.toThrow();
    await prisma.loginAttempt.deleteMany({ where: { identifierHash: hash } });
  });

  it("a sessao inclui STRICT_TRANS_TABLES", async () => {
    const [row] = await prisma.$queryRaw`SELECT @@SESSION.sql_mode AS mode`;
    expect(row.mode).toContain("STRICT_TRANS_TABLES");
  });

  it("aceita o que cabe", async () => {
    await prisma.$executeRaw`
      INSERT INTO audit_logs (id, action, entity_type, created_at)
      VALUES (${randomUUID()}, 'ok', 'strict-test', NOW(3))`;
    expect(await prisma.auditLog.count({ where: { entityType: "strict-test" } })).toBe(1);
  });
});
