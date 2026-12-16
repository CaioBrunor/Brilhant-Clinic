import { beforeEach, describe, expect, it, vi } from "vitest";
import { makeApp, resetDb, settle } from "../../../test/helpers.js";
import { loginStaff, makeClock, seedStaff } from "../../../test/staff.js";

// Secao 11.2: "os tres candidatos (passo atual, anterior e seguinte) sao sempre calculados e
// comparados com timingSafeEqual; para conta inexistente ou sem segundo fator, o mesmo calculo roda
// sobre um segredo ficticio. Assim o tempo nao revela nada." O tempo em si nao e confiavel num
// teste; o que se confere e o trabalho: quantas comparacoes de 6 digitos o login fez.
// O espiao mantem o comportamento real (so conta as chamadas).
vi.mock("node:crypto", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, timingSafeEqual: vi.fn(actual.timingSafeEqual) };
});

const { timingSafeEqual } = await import("node:crypto");

// Comparacoes do codigo de 6 digitos (os demais usos de timingSafeEqual comparam hashes de 32 bytes).
const codeComparisons = () =>
  timingSafeEqual.mock.calls.filter(([a, b]) => a.length === 6 && b.length === 6).length;

describe("login do painel: o segundo fator custa o mesmo para qualquer conta", () => {
  let clock;
  let app;
  let staff;

  beforeEach(async () => {
    await resetDb();
    clock = makeClock();
    app = makeApp({ now: clock });
    staff = await seedStaff({ role: "OWNER" });
    timingSafeEqual.mockClear();
  });

  async function attempt(overrides) {
    timingSafeEqual.mockClear();
    const res = await loginStaff(app, staff, { now: clock, ...overrides });
    await settle(app);
    return res;
  }

  it("conta real, senha certa e codigo errado: compara os tres candidatos", async () => {
    const res = await attempt({ code: "000000" });
    expect(res.status).toBe(401);
    expect(codeComparisons()).toBe(3);
  });

  it("e-mail inexistente: o mesmo calculo roda sobre o segredo ficticio (3 comparacoes)", async () => {
    const res = await attempt({ email: "ninguem@example.com", code: "123456" });
    expect(res.status).toBe(401);
    expect(codeComparisons()).toBe(3);
  });

  it("conta desativada: 3 comparacoes, e a resposta e a mesma", async () => {
    const disabled = await seedStaff({ disabled: true });
    timingSafeEqual.mockClear();
    const res = await loginStaff(app, disabled, { now: clock });
    await settle(app);
    expect(res.status).toBe(401);
    expect(codeComparisons()).toBe(3);
  });

  it("conta sem primeiro acesso (sem senha nem segredo): 3 comparacoes", async () => {
    const pending = await seedStaff({ setup: false });
    timingSafeEqual.mockClear();
    const res = await loginStaff(app, pending, { now: clock, code: "123456" });
    await settle(app);
    expect(res.status).toBe(401);
    expect(codeComparisons()).toBe(3);
  });

  it("senha errada com o codigo certo: ainda compara os tres (a senha nao decide antes)", async () => {
    const res = await attempt({ password: "senha-errada-123" });
    expect(res.status).toBe(401);
    expect(codeComparisons()).toBe(3);
  });

  it("codigo fora de /^\\d{6}$/ e recusado antes de qualquer comparacao, em qualquer conta", async () => {
    for (const code of ["12345", "1234567", "12 456", "１２３４５６"]) {
      for (const email of [staff.email, "ninguem@example.com"]) {
        const res = await attempt({ email, code });
        expect(res.status, `${email} ${code}`).toBe(401);
        expect(codeComparisons(), `${email} ${code}`).toBe(0);
      }
    }
  });
});
