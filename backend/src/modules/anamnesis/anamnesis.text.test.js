import { describe, expect, it } from "vitest";
import { cleanText, foldForCompare } from "./anamnesis.text.js";

describe("cleanText", () => {
  it("apara as pontas e transforma vazio em null", () => {
    expect(cleanText("  Olá  ")).toBe("Olá");
    expect(cleanText("   ")).toBeNull();
    expect(cleanText("")).toBeNull();
  });

  it("remove caracteres de direcao de texto (U+202A a U+202E e U+2066 a U+2069)", () => {
    expect(cleanText("a\u202Eb\u202Ac\u202Bd\u202Ce\u202Df")).toBe("abcdef");
    expect(cleanText("x\u2066y\u2067z\u2068w\u2069")).toBe("xyzw");
  });

  it("remove marcas de direcao soltas e caracteres de largura zero", () => {
    expect(cleanText("a\u200Eb\u200Fc\u061Cd")).toBe("abcd");
    expect(cleanText("a\u200Bb\u200Cc\u200Dd\u2060e\uFEFFf")).toBe("abcdef");
  });

  it("um texto so de invisiveis vira null", () => {
    expect(cleanText("\u200B\u202E ")).toBeNull();
  });

  it("recusa caractere de controle (null) em texto de uma linha, inclusive quebra de linha", () => {
    expect(cleanText("a\u0000b")).toBe(false);
    expect(cleanText("a\nb")).toBe(false);
    expect(cleanText("a\tb")).toBe(false);
    expect(cleanText("a\u007Fb")).toBe(false);
  });

  it("texto longo: aceita quebra de linha e converte CRLF e CR em LF; recusa outros controles", () => {
    expect(cleanText("a\r\nb\rc\nd", { multiline: true })).toBe("a\nb\nc\nd");
    expect(cleanText("a\u0000b", { multiline: true })).toBe(false);
    expect(cleanText("a\tb", { multiline: true })).toBe(false);
  });

  it("nao mexe em acentos nem emoji", () => {
    expect(cleanText("Não sei — ação 🙂")).toBe("Não sei — ação 🙂");
  });

  it("normaliza para NFC (a + til combinante vira o caractere unico)", () => {
    expect(cleanText("ão")).toBe("ão");
    expect(cleanText("a​̃")).toBe("ã");
  });

  it("nao-string vira false", () => {
    expect(cleanText(5)).toBe(false);
    expect(cleanText(null)).toBe(false);
  });
});

describe("foldForCompare", () => {
  it("ignora maiusculas, acentos e espacos repetidos", () => {
    expect(foldForCompare("  Às  Vezes ")).toBe(foldForCompare("as vezes"));
    expect(foldForCompare("João")).toBe("joao");
  });
});
