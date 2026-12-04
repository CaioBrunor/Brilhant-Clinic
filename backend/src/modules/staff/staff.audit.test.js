import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { makeApp, resetDb, settle } from "../../../test/helpers.js";
import { loginStaff, makeClock, seedStaff } from "../../../test/staff.js";

const MINUTE = 60 * 1000;

describe("auditoria da entrada da equipe", () => {
  let clock;
  let app;
  let staff;

  beforeEach(async () => {
    await resetDb();
    clock = makeClock();
    app = makeApp({ now: clock });
    staff = await seedStaff({ name: "Carla Teste" });
  });

  const rows = () => prisma.auditLog.findMany({ orderBy: [{ createdAt: "asc" }, { action: "asc" }] });
  const fail = async (overrides) => {
    const res = await loginStaff(app, staff, { now: clock, ...overrides });
    await settle(app);
    return res;
  };

  it("login aceito grava uma linha com o autor, o IP e se usou codigo de recuperacao", async () => {
    await loginStaff(app, staff, { now: clock });

    const [row, ...rest] = await rows();
    expect(rest).toHaveLength(0);
    expect(row).toMatchObject({
      action: "staff.login",
      entityType: "staff_user",
      entityId: staff.id,
      actorStaffId: staff.id,
      details: '{"recoveryCode":false}',
      createdAt: clock(),
    });
    expect(row.ip).toBeTruthy();
  });

  it("login com codigo de recuperacao grava tambem o uso do codigo, com quantos restam", async () => {
    await loginStaff(app, staff, { now: clock, code: staff.recoveryCodes[0] });

    const all = await rows();
    expect(all.map((row) => row.action).sort()).toEqual(["staff.login", "staff.recovery_code_used"]);
    const used = all.find((row) => row.action === "staff.recovery_code_used");
    expect(used.details).toBe('{"remaining":9}');
    expect(used.ip).toBeNull();
    expect(JSON.parse(all.find((row) => row.action === "staff.login").details)).toEqual({ recoveryCode: true });
  });

  it("recusas NAO geram uma linha por tentativa: so somam 1 na conta", async () => {
    for (let i = 0; i < 4; i += 1) await fail({ password: "senha-errada-123" });

    expect(await prisma.auditLog.count()).toBe(0);
    expect((await prisma.staffUser.findUniqueOrThrow({ where: { id: staff.id } })).failedLoginsSinceLastLogin).toBe(4);
  });

  it("a transicao para o bloqueio por e-mail grava UMA linha, com IP", async () => {
    for (let i = 0; i < 5; i += 1) await fail({ password: "senha-errada-123" });
    // Tentativas ja bloqueadas (429) nao gravam mais nada.
    await fail({});
    await fail({});

    const all = await rows();
    expect(all).toHaveLength(1);
    expect(all[0]).toMatchObject({ action: "staff.lockout", entityId: staff.id, actorStaffId: null, details: '{"reason":"EMAIL"}' });
    expect(all[0].ip).toBeTruthy();
  });

  it("a transicao para o bloqueio por codigos errados grava UMA linha CODE_FAILURES", async () => {
    for (let i = 0; i < 10; i += 1) {
      await fail({ code: "000000" });
      clock.advance(16 * MINUTE);
    }
    await fail({});

    const lockouts = (await rows()).filter((row) => row.action === "staff.lockout");
    expect(lockouts).toHaveLength(1);
    expect(lockouts[0].details).toBe('{"reason":"CODE_FAILURES"}');
  });

  it("no login aceito seguinte grava UMA linha agregada com o total de recusas, sem IP", async () => {
    await fail({ password: "senha-errada-123" });
    await fail({ code: "000000" });
    await fail({ password: "outra-errada-123" });
    clock.advance(MINUTE);
    await loginStaff(app, staff, { now: clock });

    const refused = (await rows()).filter((row) => row.action === "staff.login_refused");
    expect(refused).toHaveLength(1);
    expect(refused[0]).toMatchObject({ entityId: staff.id, details: '{"count":3}', ip: null });
    expect(await prisma.auditLog.count({ where: { action: "staff.login" } })).toBe(1);

    // Sem recusas desde a entrada anterior, nao ha linha agregada.
    clock.advance(MINUTE);
    await loginStaff(app, staff, { now: clock });
    expect(await prisma.auditLog.count({ where: { action: "staff.login_refused" } })).toBe(1);
  });

  it("e-mail que nao e de conta da equipe nao grava auditoria", async () => {
    await fail({ email: "ninguem@example.com" });
    for (let i = 0; i < 6; i += 1) await fail({ email: "ninguem@example.com" });
    expect(await prisma.auditLog.count()).toBe(0);
  });

  it("nenhuma linha de auditoria traz nome, e-mail, senha ou codigo", async () => {
    await fail({ password: "senha-errada-123" });
    await loginStaff(app, staff, { now: clock, code: staff.recoveryCodes[0] });

    const dump = JSON.stringify(await rows());
    for (const value of ["Carla Teste", staff.email, staff.password, "senha-errada-123", staff.recoveryCodes[0]]) {
      expect(dump).not.toContain(value);
    }
  });
});
