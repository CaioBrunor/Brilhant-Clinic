import { afterEach, describe, expect, it, vi } from "vitest";

// Um bcrypt.hash disparado na importacao e que ninguem espera fica rodando quando o Vitest
// encerra o worker no fim do arquivo, e isso derruba o processo inteiro no Windows (0xC0000409).
// Por isso nenhum modulo pode gerar o hash ficticio ao ser importado.
vi.mock("bcrypt", () => ({
  default: {
    hash: vi.fn(async () => "$2b$04$hashficticiodotesteeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee"),
    compare: vi.fn(async () => false),
  },
}));

const { default: bcrypt } = await import("bcrypt");

afterEach(() => {
  vi.resetModules();
  bcrypt.hash.mockClear();
});

describe("hash ficticio do login", () => {
  it("importar os servicos de login nao gera hash", async () => {
    await import("../modules/auth/auth.service.js");
    await import("../modules/staff/staff.service.js");

    expect(bcrypt.hash).not.toHaveBeenCalled();
  });

  it("e gerado uma vez so, no primeiro uso, e reaproveitado", async () => {
    const { getDummyHash } = await import("./dummyHash.js");

    const [first, second] = await Promise.all([getDummyHash(), getDummyHash()]);

    expect(bcrypt.hash).toHaveBeenCalledTimes(1);
    expect(second).toBe(first);
  });
});
