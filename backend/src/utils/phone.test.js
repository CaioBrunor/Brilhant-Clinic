import { describe, expect, it } from "vitest";
import { normalizePhoneBR } from "./phone.js";

describe("normalizePhoneBR", () => {
  it.each([
    ["(83) 98808-1231", "+5583988081231"],
    ["83988081231", "+5583988081231"],
    ["+55 83 98808-1231", "+5583988081231"],
    ["+5583988081231", "+5583988081231"],
    ["55 83 98808-1231", "+5583988081231"],
    ["083 98808-1231", "+5583988081231"],
    ["  (83)98808.1231  ", "+5583988081231"],
    ["(83) 3321-4567", "+558333214567"],
    ["55988081231", "+5555988081231"], // DDD 55 sem codigo do pais
  ])("normaliza %j para %s", (entrada, esperado) => {
    expect(normalizePhoneBR(entrada)).toBe(esperado);
  });

  it.each([
    [""],
    ["   "],
    ["123"],
    ["8398808123"], // 10 digitos com 9 inicial: celular sem digito
    ["83 88808-1231"], // celular precisa comecar com 9
    ["(00) 98808-1231"], // DDD invalido
    ["(03) 98808-1231"],
    ["+1 415 555 2671"], // outro pais
    ["abc83988081231"],
    ["83988081231 ramal 2"],
    ["+55+83988081231"],
    ["839880812311"],
    [null],
    [undefined],
    [8398808123],
    [{}],
  ])("rejeita %j", (entrada) => {
    expect(normalizePhoneBR(entrada)).toBeNull();
  });

  it("devolve no maximo 14 caracteres, cabendo em VARCHAR(16)", () => {
    expect(normalizePhoneBR("(83) 98808-1231").length).toBeLessThanOrEqual(16);
  });
});
