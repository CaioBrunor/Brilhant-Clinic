import { describe, expect, it } from "vitest";
import {
  generateResetCode,
  hashLoginIdentifier,
  hashResetCode,
  hashResetRequestIdentifier,
  safeEqualHex,
} from "./crypto.js";

describe("codigo de recuperacao de senha", () => {
  it("gera 6 digitos (inclusive com zeros a esquerda) e nao repete sempre o mesmo valor", () => {
    const codes = Array.from({ length: 300 }, () => generateResetCode());

    expect(codes.every((code) => /^\d{6}$/.test(code))).toBe(true);
    expect(new Set(codes).size).toBeGreaterThan(250);
  });

  it("hashResetCode e um HMAC em hex, estavel e amarrado ao usuario e ao codigo", () => {
    const hash = hashResetCode("user-1", "123456");

    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hashResetCode("user-1", "123456")).toBe(hash);
    expect(hashResetCode("user-2", "123456")).not.toBe(hash);
    expect(hashResetCode("user-1", "123457")).not.toBe(hash);
    expect(hash).not.toContain("123456");
  });

  it("o hash do codigo usa chave propria: nao coincide com o do login para o mesmo texto", () => {
    expect(hashResetCode("user-1", "123456")).not.toBe(hashLoginIdentifier("user-1:123456"));
  });

  it("o identificador do limite de pedidos usa outra chave: nunca coincide com o do login", () => {
    const email = "maria@example.com";

    expect(hashResetRequestIdentifier(email)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashResetRequestIdentifier(email)).toBe(hashResetRequestIdentifier(email));
    expect(hashResetRequestIdentifier(email)).not.toBe(hashLoginIdentifier(email));
    expect(hashResetRequestIdentifier("outra@example.com")).not.toBe(hashResetRequestIdentifier(email));
  });
});

describe("safeEqualHex", () => {
  const a = "a".repeat(64);

  it("compara dois hex iguais e diferentes", () => {
    expect(safeEqualHex(a, a)).toBe(true);
    expect(safeEqualHex(a, "b".repeat(64))).toBe(false);
    expect(safeEqualHex(a, `${"a".repeat(63)}b`)).toBe(false);
  });

  it("tamanhos diferentes nao lancam erro: so retorna false", () => {
    expect(safeEqualHex(a, "aa")).toBe(false);
    expect(safeEqualHex("", a)).toBe(false);
  });
});
