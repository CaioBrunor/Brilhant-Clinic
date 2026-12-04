import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Prisma } from "@prisma/client";
import { prisma } from "./prisma.js";
import { resetDb } from "../../test/helpers.js";

// O resetDb dos testes precisa apagar TODAS as tabelas, na ordem das chaves estrangeiras: um
// arquivo que deixa consultas, bloqueios ou contas da equipe nao pode quebrar o seguinte (a falha
// "Foreign key constraint violated on patient_id" de uma limpeza parcial). Tabela nova no schema sem
// a linha correspondente no resetDb faz este teste falhar.
describe("resetDb (test/helpers.js)", () => {
  const source = readFileSync(new URL("../../test/helpers.js", import.meta.url), "utf8");
  const camel = (name) => name[0].toLowerCase() + name.slice(1);

  it("tem uma linha de limpeza para cada modelo do schema", () => {
    for (const model of Object.keys(Prisma.ModelName)) {
      expect(source, model).toContain(`prisma.${camel(model)}.deleteMany()`);
    }
  });

  it("apaga tudo, mesmo com consultas, bloqueios, lancamentos, estoque, notas e equipe espalhados", async () => {
    const staff = await prisma.staffUser.create({
      data: { name: "Fulana", email: `${Date.now()}@example.com`, role: "RECEPTION" },
    });
    const user = await prisma.user.create({
      data: { name: "Maria", email: `m${Date.now()}@example.com`, phone: "+5583988081231", passwordHash: "x".repeat(60) },
    });
    const professional = await prisma.professional.create({ data: { name: "Profissional" } });
    const service = await prisma.service.create({
      data: { slug: `s-${Date.now()}`, name: "Servico", category: "DENTISTRY" },
    });
    const startsAt = new Date("2030-03-05T12:00:00Z");
    const appointment = await prisma.appointment.create({
      data: {
        patientId: user.id,
        professionalId: professional.id,
        serviceId: service.id,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 3600000),
        status: "COMPLETED",
        createdByStaffId: staff.id,
      },
    });
    await prisma.appointmentRating.create({ data: { appointmentId: appointment.id, score: 9 } });
    await prisma.financeEntry.create({
      data: { kind: "INCOME", amountCents: 100, occurredOn: new Date("2030-03-05"), appointmentId: appointment.id, createdByStaffId: staff.id },
    });
    await prisma.scheduleBlock.create({
      data: { professionalId: professional.id, startsAt, endsAt: new Date(startsAt.getTime() + 3600000), createdByStaffId: staff.id },
    });
    const item = await prisma.stockItem.create({ data: { name: `Item ${Date.now()}`, createdByStaffId: staff.id } });
    await prisma.stockEvent.create({ data: { stockItemId: item.id, kind: "RAN_OUT", createdByStaffId: staff.id } });
    await prisma.auditLog.create({ data: { action: "staff.login", entityType: "staff_user", actorStaffId: staff.id } });
    await prisma.staffSession.create({
      data: { staffUserId: staff.id, tokenHash: "a".repeat(64), expiresAt: new Date(Date.now() + 3600000) },
    });
    await prisma.staffSetupToken.create({
      data: { staffUserId: staff.id, tokenHash: "b".repeat(64), expiresAt: new Date(Date.now() + 3600000), createdByStaffId: staff.id },
    });

    await resetDb();

    for (const model of Object.keys(Prisma.ModelName)) {
      expect(await prisma[camel(model)].count(), model).toBe(0);
    }
  });
});
