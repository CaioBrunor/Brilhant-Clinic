import { describe, expect, it, vi } from "vitest";

// Espiona o timingSafeEqual sem trocar o comportamento: prova que os tres candidatos sao sempre
// comparados.
vi.mock("node:crypto", async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, timingSafeEqual: vi.fn(actual.timingSafeEqual) };
});

const { timingSafeEqual } = await import("node:crypto");
const {
  TOTP_STEP_SECONDS,
  base32Decode,
  base32Encode,
  buildOtpauthUri,
  generateTotpSecret,
  hotp,
  stepOf,
  totpCode,
  verifyTotp,
} = await import("./totp.js");

// Apendice B da RFC 6238 (SHA-1): segredo ASCII "12345678901234567890", valores de 8 digitos.
const RFC_SECRET = Buffer.from("12345678901234567890", "ascii");
const RFC_VECTORS = [
  [59, "94287082"],
  [1111111109, "07081804"],
  [1111111111, "14050471"],
  [1234567890, "89005924"],
  [2000000000, "69279037"],
  [20000000000, "65353130"],
];

describe("TOTP (RFC 6238, SHA-1)", () => {
  it.each(RFC_VECTORS)("T=%i gera %s com 8 digitos e os 6 ultimos com 6 digitos", (seconds, eight) => {
    const step = Math.floor(seconds / TOTP_STEP_SECONDS);
    expect(hotp(RFC_SECRET, step, 8)).toBe(eight);
    expect(totpCode(RFC_SECRET, step)).toBe(eight.slice(2));
  });

  it("stepOf usa passos de 30 s", () => {
    expect(stepOf(new Date(59_000))).toBe(1);
    expect(stepOf(new Date(60_000))).toBe(2);
  });

  describe("base32 (RFC 4648, sem preenchimento)", () => {
    it("vetores da RFC 4648", () => {
      const cases = [
        ["", ""],
        ["f", "MY"],
        ["fo", "MZXQ"],
        ["foo", "MZXW6"],
        ["foob", "MZXW6YQ"],
        ["fooba", "MZXW6YTB"],
        ["foobar", "MZXW6YTBOI"],
      ];
      for (const [plain, encoded] of cases) {
        expect(base32Encode(Buffer.from(plain))).toBe(encoded);
        expect(base32Decode(encoded).toString()).toBe(plain);
      }
    });

    it("ida e volta de um segredo aleatorio de 20 bytes", () => {
      const secret = generateTotpSecret();
      expect(secret).toHaveLength(20);
      expect(base32Decode(base32Encode(secret)).equals(secret)).toBe(true);
    });

    it("recusa caractere fora do alfabeto", () => {
      expect(() => base32Decode("AB1C")).toThrow();
    });
  });

  describe("verifyTotp", () => {
    const now = new Date(1234567890_000); // passo 41152263
    const step = stepOf(now);
    const code = (s) => totpCode(RFC_SECRET, s);

    it("aceita o passo atual, o anterior e o seguinte, e informa o passo que casou", () => {
      expect(verifyTotp(RFC_SECRET, code(step), { now })).toEqual({ valid: true, step });
      expect(verifyTotp(RFC_SECRET, code(step - 1), { now })).toEqual({ valid: true, step: step - 1 });
      expect(verifyTotp(RFC_SECRET, code(step + 1), { now })).toEqual({ valid: true, step: step + 1 });
    });

    it("recusa dois passos de diferenca", () => {
      expect(verifyTotp(RFC_SECRET, code(step - 2), { now }).valid).toBe(false);
      expect(verifyTotp(RFC_SECRET, code(step + 2), { now }).valid).toBe(false);
    });

    it("so aceita passo maior que o ultimo usado", () => {
      expect(verifyTotp(RFC_SECRET, code(step), { now, lastStep: step }).valid).toBe(false);
      expect(verifyTotp(RFC_SECRET, code(step - 1), { now, lastStep: step }).valid).toBe(false);
      expect(verifyTotp(RFC_SECRET, code(step + 1), { now, lastStep: step })).toEqual({
        valid: true,
        step: step + 1,
      });
    });

    it("compara sempre os tres candidatos, mesmo quando o primeiro casa", () => {
      timingSafeEqual.mockClear();
      verifyTotp(RFC_SECRET, code(step - 1), { now });
      expect(timingSafeEqual).toHaveBeenCalledTimes(3);

      timingSafeEqual.mockClear();
      verifyTotp(RFC_SECRET, "000000", { now });
      expect(timingSafeEqual).toHaveBeenCalledTimes(3);
    });

    it.each(["12345", "1234567", " 123456", "123456 ", "12 456", "１２３４５６", "abcdef", "", "12345a"])(
      "recusa %j antes de qualquer comparacao",
      (bad) => {
        timingSafeEqual.mockClear();
        expect(verifyTotp(RFC_SECRET, bad, { now }).valid).toBe(false);
        expect(timingSafeEqual).not.toHaveBeenCalled();
      },
    );

    it("recusa valores que nao sao texto", () => {
      expect(verifyTotp(RFC_SECRET, 123456, { now }).valid).toBe(false);
      expect(verifyTotp(RFC_SECRET, undefined, { now }).valid).toBe(false);
    });
  });

  it("buildOtpauthUri monta o endereco para o app autenticador, escapando o rotulo", () => {
    const uri = buildOtpauthUri({
      secretBase32: "MZXW6YTB",
      account: "ana+teste@example.com",
      issuer: "Painel Brilhant Clinic",
    });
    expect(uri.startsWith("otpauth://totp/")).toBe(true);
    expect(uri).toContain("Painel%20Brilhant%20Clinic:ana%2Bteste%40example.com");
    expect(uri).toContain("secret=MZXW6YTB");
    expect(uri).toContain("issuer=Painel%20Brilhant%20Clinic");
    expect(uri).toContain("algorithm=SHA1&digits=6&period=30");
  });
});
