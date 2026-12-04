import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { resetDb } from "../../../test/helpers.js";
import { AUDIT_ACTIONS } from "./audit.actions.js";
import { purgeExpiredAudit, recordAudit, retentionCutoff } from "./audit.service.js";

const NOW = new Date("2031-06-15T12:00:00Z");

function seedStaff() {
  return prisma.staffUser.create({
    data: { name: "Fulana Teste", email: `${randomUUID()}@example.com`, role: "RECEPTION" },
  });
}

describe("auditoria: gravacao", () => {
  beforeEach(resetDb);

  it("grava a acao com a entidade da lista fechada, o autor e os detalhes em JSON", async () => {
    const staff = await seedStaff();
    await recordAudit(prisma, {
      action: "staff.sessions_revoked",
      actorStaffId: staff.id,
      entityId: staff.id,
      details: { count: 2 },
      now: NOW,
    });

    const row = await prisma.auditLog.findFirstOrThrow();
    expect(row).toMatchObject({
      action: "staff.sessions_revoked",
      entityType: "staff_user",
      entityId: staff.id,
      actorStaffId: staff.id,
      ip: null,
    });
    expect(JSON.parse(row.details)).toEqual({ count: 2 });
    expect(row.createdAt).toEqual(NOW);
  });

  it("acao sem detalhes grava details nulo", async () => {
    const staff = await seedStaff();
    await recordAudit(prisma, {
      action: "staff.password_changed",
      actorStaffId: staff.id,
      entityId: staff.id,
    });
    expect((await prisma.auditLog.findFirstOrThrow()).details).toBeNull();
  });

  it("recusa acao fora da lista fechada, sem gravar nada", async () => {
    await expect(recordAudit(prisma, { action: "staff.inventada" })).rejects.toThrow(/desconhecida/);
    expect(await prisma.auditLog.count()).toBe(0);
  });

  it("a gravacao falha se `details` tiver uma chave fora do esquema da acao", async () => {
    const staff = await seedStaff();
    for (const details of [
      { count: 1, name: "Maria" },
      { count: 1, email: "maria@example.com" },
      { count: 1, phone: "+5583988081231" },
      { count: 1, password: "segredo-123" },
      { count: 1, token: "abc" },
    ]) {
      await expect(
        recordAudit(prisma, { action: "staff.sessions_revoked", actorStaffId: staff.id, details }),
      ).rejects.toThrow();
    }
    expect(await prisma.auditLog.count()).toBe(0);
  });

  it("recusa detalhes de tipo errado, ausentes quando exigidos ou presentes quando a acao nao tem", async () => {
    await expect(
      recordAudit(prisma, { action: "staff.sessions_revoked", details: { count: "2" } }),
    ).rejects.toThrow();
    await expect(recordAudit(prisma, { action: "staff.sessions_revoked" })).rejects.toThrow();
    await expect(
      recordAudit(prisma, { action: "staff.password_changed", details: { count: 1 } }),
    ).rejects.toThrow();
  });

  it("o IP so entra nos eventos de entrada da equipe", async () => {
    const staff = await seedStaff();
    await recordAudit(prisma, {
      action: "staff.login",
      actorStaffId: staff.id,
      entityId: staff.id,
      details: { recoveryCode: false },
      ip: "203.0.113.7",
    });
    expect((await prisma.auditLog.findFirstOrThrow()).ip).toBe("203.0.113.7");

    await expect(
      recordAudit(prisma, { action: "staff.password_changed", actorStaffId: staff.id, ip: "203.0.113.7" }),
    ).rejects.toThrow(/IP/);
    expect(await prisma.auditLog.count()).toBe(1);
  });

  it("so as acoes de entrada aceitam IP (D21)", () => {
    const withIp = Object.entries(AUDIT_ACTIONS)
      .filter(([, definition]) => definition.ip)
      .map(([action]) => action)
      .sort();
    expect(withIp).toEqual(
      [
        "staff.access_reset",
        "staff.login",
        "staff.login_refused",
        "staff.lockout",
        "staff.setup_completed",
      ].sort(),
    );
  });

  it("nenhum esquema de detalhes aceita chave de dado pessoal", () => {
    const forbidden = ["name", "email", "phone", "reason", "description", "password", "code", "token"];
    for (const [action, definition] of Object.entries(AUDIT_ACTIONS)) {
      if (!definition.details) continue;
      for (const key of forbidden) {
        expect(definition.details.safeParse({ [key]: "x" }).success, `${action} aceita ${key}`).toBe(
          false,
        );
      }
    }
  });
});

describe("auditoria: retencao (12 meses)", () => {
  beforeEach(resetDb);

  it("o corte e 12 meses antes do relogio", () => {
    expect(retentionCutoff(NOW)).toEqual(new Date("2030-06-15T12:00:00Z"));
  });

  it("apaga so o que venceu", async () => {
    const staff = await seedStaff();
    const base = {
      action: "staff.password_changed",
      entityType: "staff_user",
      actorStaffId: staff.id,
    };
    await prisma.auditLog.createMany({
      data: [
        { ...base, createdAt: new Date("2030-06-15T11:59:59Z") }, // venceu
        { ...base, createdAt: new Date("2030-01-01T00:00:00Z") }, // venceu
        { ...base, createdAt: new Date("2030-06-15T12:00:00Z") }, // no limite: fica
        { ...base, createdAt: new Date("2031-06-01T00:00:00Z") }, // recente
      ],
    });

    const removed = await purgeExpiredAudit(prisma, NOW);

    expect(removed).toBe(2);
    expect(await prisma.auditLog.count()).toBe(2);
    expect(await purgeExpiredAudit(prisma, NOW)).toBe(0);
  });
});
