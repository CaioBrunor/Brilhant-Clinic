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

describe("auditoria: acoes da ampliacao de 2026-12-07", () => {
  beforeEach(resetDb);

  const UUID = "00000000-0000-4000-8000-000000000000";
  // Uma entrada valida por acao nova, com a entidade esperada (secao 17.9).
  const VALID = {
    "staff.permissions_changed": ["staff_user", { granted: ["anamnesis.view"], revoked: ["stock.manage"] }],
    "finance.fixed_expense_created": ["fixed_expense", { marketing: true, generatedMonths: 3 }],
    "finance.fixed_expense_updated": ["fixed_expense", { fields: ["amountCents", "endMonth"] }],
    "finance.fixed_expense_ended": ["fixed_expense", undefined],
    "finance.fixed_expense_deleted": ["fixed_expense", { removedEntries: 4 }],
    "settings.service_updated": ["service", { fields: ["faceRegions", "priceCents"] }],
    "anamnesis.template_created": ["anamnesis_template", { questions: 12 }],
    "anamnesis.template_updated": ["anamnesis_template", { version: 2, questions: 12 }],
    "anamnesis.template_visibility_changed": ["anamnesis_template", { active: false }],
    "anamnesis.template_reviewed": ["anamnesis_template", undefined],
    "anamnesis.record_created": ["anamnesis_record", { appointmentId: UUID, builtinTemplate: true }],
    "anamnesis.record_updated": ["anamnesis_record", { appointmentId: UUID, version: 2 }],
    "anamnesis.record_viewed": ["anamnesis_record", { appointmentId: UUID }],
    "anamnesis.record_deleted": ["anamnesis_record", { appointmentId: UUID }],
    "anamnesis.records_rekeyed": ["anamnesis_record", { count: 7 }],
    "stock.item_removed": ["stock_item", { outcome: "ARCHIVED" }],
    "stock.item_updated": ["stock_item", { fields: ["active"], active: true }],
  };

  it("cada acao nova grava com a entidade certa, sem IP", async () => {
    for (const [action, [entityType, details]] of Object.entries(VALID)) {
      expect(AUDIT_ACTIONS[action]?.entityType, action).toBe(entityType);
      expect(AUDIT_ACTIONS[action].ip, action).toBe(false);
      await recordAudit(prisma, { action, entityId: action.startsWith("anamnesis.records_rekeyed") ? null : UUID, details });
    }
    expect(await prisma.auditLog.count()).toBe(Object.keys(VALID).length);
  });

  it("chave fora do esquema faz a gravacao falhar em cada acao nova (nenhum texto livre cabe)", async () => {
    for (const [action, [, details]] of Object.entries(VALID)) {
      if (details === undefined) {
        await expect(recordAudit(prisma, { action, details: { name: "Maria" } }), action).rejects.toThrow();
        continue;
      }
      for (const extra of [{ name: "Maria" }, { title: "Titulo" }, { answer: "CANARIO-SAUDE-7319" }, { amountCents: 100 }]) {
        await expect(recordAudit(prisma, { action, details: { ...details, ...extra } }), action).rejects.toThrow();
      }
    }
    expect(await prisma.auditLog.count()).toBe(0);
  });

  it("staff.permissions_changed exige ao menos uma mudanca e so as 8 liberaveis", async () => {
    const action = "staff.permissions_changed";
    await expect(recordAudit(prisma, { action, details: { granted: [], revoked: [] } })).rejects.toThrow();
    await expect(recordAudit(prisma, { action, details: { granted: ["finance.view"], revoked: [] } })).rejects.toThrow();
    await expect(recordAudit(prisma, { action, details: { granted: ["offsite.withdraw"], revoked: [] } })).rejects.toThrow();
    await expect(recordAudit(prisma, { action, details: { granted: [], revoked: ["anamnesis.fill"] } })).resolves.toBeDefined();
  });

  it("stock.item_updated aceita active so como booleano; anamnesis nao aceita appointmentId fora de UUID", async () => {
    await expect(recordAudit(prisma, { action: "stock.item_updated", details: { fields: ["active"], active: "sim" } })).rejects.toThrow();
    await expect(
      recordAudit(prisma, { action: "anamnesis.record_viewed", details: { appointmentId: "Maria Silva" } }),
    ).rejects.toThrow();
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
