import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "../../database/prisma.js";
import { resetDb } from "../../../test/helpers.js";
import { cleanupExpired } from "./auth.service.js";

const HOUR = 60 * 60 * 1000;
const NOW = new Date("2030-03-04T12:00:00Z");
const ago = (ms) => new Date(NOW.getTime() - ms);
const ahead = (ms) => new Date(NOW.getTime() + ms);

const id = (char) => char.repeat(64);

async function attempt({ hash, scope, updatedAt, lockedUntil = null }) {
  await prisma.loginAttempt.create({
    data: { identifierHash: hash, scope, failures: 5, windowStartedAt: updatedAt, lockedUntil, updatedAt },
  });
  // O Prisma ignora updatedAt na criacao (@updatedAt): grava o valor combinado.
  await prisma.$executeRaw`UPDATE login_attempts SET updated_at = ${updatedAt} WHERE identifier_hash = ${hash}`;
}

const survivors = async () =>
  (await prisma.loginAttempt.findMany({ select: { identifierHash: true } }))
    .map((row) => row.identifierHash)
    .sort();

describe("limpeza de tentativas de login (deleteStaleLoginAttempts)", () => {
  beforeEach(resetDb);

  it("nunca apaga linha com locked_until no futuro, mesmo sem atividade ha muito tempo", async () => {
    await attempt({ hash: id("a"), scope: "LOGIN", updatedAt: ago(5 * HOUR), lockedUntil: ahead(HOUR) });
    await attempt({ hash: id("b"), scope: "STAFF_CODE_FAILURES", updatedAt: ago(30 * HOUR), lockedUntil: ahead(HOUR) });

    await cleanupExpired(NOW);

    expect(await survivors()).toEqual([id("a"), id("b")]);
  });

  it("um contador STAFF_CODE_FAILURES com 23 h e com bloqueio de 24 h sobrevive a rotina de hora em hora", async () => {
    // O 10o erro foi ha 23 h: o bloqueio vai ate daqui a 1 h.
    await attempt({
      hash: id("c"),
      scope: "STAFF_CODE_FAILURES",
      updatedAt: ago(23 * HOUR),
      lockedUntil: ahead(1 * HOUR),
    });

    await cleanupExpired(NOW);
    await cleanupExpired(new Date(NOW.getTime() + 30 * 60 * 1000));

    expect(await survivors()).toEqual([id("c")]);
  });

  it("STAFF_CODE_FAILURES sem bloqueio ainda conta falhas de 24 h: so sai depois de 25 h", async () => {
    await attempt({ hash: id("d"), scope: "STAFF_CODE_FAILURES", updatedAt: ago(24 * HOUR) });
    await attempt({ hash: id("e"), scope: "STAFF_CODE_FAILURES", updatedAt: ago(26 * HOUR) });

    const result = await cleanupExpired(NOW);

    expect(result.loginAttempts).toBe(1);
    expect(await survivors()).toEqual([id("d")]);
  });

  it("os contadores do site e do painel continuam saindo 1 h depois da ultima atividade", async () => {
    for (const [char, scope] of [
      ["1", "LOGIN"],
      ["2", "RESET_REQUEST"],
      ["3", "STAFF_LOGIN"],
      ["4", "STAFF_REAUTH"],
    ]) {
      await attempt({ hash: id(char), scope, updatedAt: ago(2 * HOUR) });
    }
    await attempt({ hash: id("5"), scope: "LOGIN", updatedAt: ago(30 * 60 * 1000) });

    const result = await cleanupExpired(NOW);

    expect(result.loginAttempts).toBe(4);
    expect(await survivors()).toEqual([id("5")]);
  });

  it("apaga o bloqueio que ja venceu e esta velho", async () => {
    await attempt({ hash: id("6"), scope: "LOGIN", updatedAt: ago(3 * HOUR), lockedUntil: ago(2 * HOUR) });
    await cleanupExpired(NOW);
    expect(await survivors()).toEqual([]);
  });
});
