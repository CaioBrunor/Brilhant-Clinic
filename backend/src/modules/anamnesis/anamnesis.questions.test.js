import { describe, expect, it } from "vitest";
import { LIMITS, parseStoredQuestions, questionsSchema, serializeQuestions, templateBodySchema } from "./anamnesis.questions.js";

const q = (overrides = {}) => ({
  label: "Pergunta?",
  type: "SIM_NAO",
  detailLabel: null,
  required: false,
  options: [],
  showWhen: null,
  ...overrides,
});
const opts = (...labels) => labels.map((label) => ({ label, exclusive: false }));
const choice = (overrides = {}) => q({ type: "ESCOLHA_UNICA", options: opts("A", "B"), ...overrides });
const multi = (overrides = {}) => q({ type: "MULTIPLA_ESCOLHA", options: opts("A", "B", "Nenhuma"), ...overrides });

const ok = (questions) => questionsSchema.safeParse(questions);
const paths = (result) => result.error.issues.map((issue) => issue.path.join("."));

describe("esquema das perguntas do modelo", () => {
  it("aceita um exemplo de cada tipo", () => {
    const result = ok([
      q(),
      q({ type: "SIM_NAO_DETALHE", detailLabel: "Qual?" }),
      q({ type: "TEXTO_CURTO" }),
      q({ type: "TEXTO_LONGO", required: true }),
      choice(),
      multi(),
    ]);
    expect(result.success).toBe(true);
  });

  it("limites de quantidade: 1 a 40 perguntas", () => {
    expect(ok([]).success).toBe(false);
    expect(ok(Array.from({ length: 40 }, () => q())).success).toBe(true);
    expect(ok(Array.from({ length: 41 }, () => q())).success).toBe(false);
  });

  it("enunciado de 1 a 200; vazio ou so invisivel e invalido; direcao e largura zero saem", () => {
    expect(ok([q({ label: "a".repeat(200) })]).success).toBe(true);
    expect(ok([q({ label: "a".repeat(201) })]).success).toBe(false);
    expect(ok([q({ label: "   " })]).success).toBe(false);
    expect(ok([q({ label: "\u202E\u200B" })]).success).toBe(false);
    expect(ok([q({ label: "Pe\u202Erg\u200Bunta" })]).data[0].label).toBe("Pergunta");
  });

  it("o limite e conferido DEPOIS de tirar os invisiveis", () => {
    expect(ok([q({ label: `${"a".repeat(200)}\u200B\u200B` })]).success).toBe(true);
  });

  it("recusa caractere de controle e quebra de linha em enunciado", () => {
    expect(ok([q({ label: "a\nb" })]).success).toBe(false);
    expect(ok([q({ label: "a\u0000b" })]).success).toBe(false);
  });

  it("detailLabel: obrigatorio so em SIM_NAO_DETALHE (1 a 60) e nulo nos outros", () => {
    expect(ok([q({ type: "SIM_NAO_DETALHE" })]).success).toBe(false);
    expect(ok([q({ type: "SIM_NAO_DETALHE", detailLabel: "a".repeat(61) })]).success).toBe(false);
    expect(ok([q({ type: "SIM_NAO", detailLabel: "Qual?" })]).success).toBe(false);
    expect(ok([q({ type: "TEXTO_CURTO", detailLabel: "Qual?" })]).success).toBe(false);
  });

  it("opcoes: so nas de escolha, de 2 a 15, de 1 a 80, sem repetir (maiusculas e acentos)", () => {
    expect(ok([choice({ options: opts("A") })]).success).toBe(false);
    expect(ok([choice({ options: opts(...Array.from({ length: 15 }, (_, i) => `O${i}`)) })]).success).toBe(true);
    expect(ok([choice({ options: opts(...Array.from({ length: 16 }, (_, i) => `O${i}`)) })]).success).toBe(false);
    expect(ok([choice({ options: opts("a".repeat(81), "B") })]).success).toBe(false);
    expect(ok([choice({ options: opts("Às vezes", "as VEZES") })]).success).toBe(false);
    expect(ok([q({ options: opts("A", "B") })]).success).toBe(false);
    expect(ok([q({ type: "TEXTO_CURTO", options: opts("A", "B") })]).success).toBe(false);
  });

  it("exclusive so em MULTIPLA_ESCOLHA, e pode haver mais de uma", () => {
    const exclusive = (labels) => opts("A", "B", "C").map((o) => ({ ...o, exclusive: labels.includes(o.label) }));
    expect(ok([multi({ options: exclusive(["C"]) })]).success).toBe(true);
    expect(ok([multi({ options: exclusive(["B", "C"]) })]).success).toBe(true);
    expect(ok([choice({ options: exclusive(["B"]) })]).success).toBe(false);
  });

  it("campo a mais em pergunta, opcao ou condicao e recusado", () => {
    expect(ok([{ ...q(), extra: 1 }]).success).toBe(false);
    expect(ok([choice({ options: [{ label: "A", exclusive: false, x: 1 }, ...opts("B")] })]).success).toBe(false);
    expect(ok([q(), q({ showWhen: { answer: true, x: 1 } })]).success).toBe(false);
  });

  describe("pergunta condicional (showWhen)", () => {
    it("so da segunda em diante", () => {
      const result = ok([q({ showWhen: { answer: true } })]);
      expect(result.success).toBe(false);
      expect(paths(result)).toContain("0.showWhen");
    });

    it("{ optionIndex } exige a anterior de escolha e a opcao existente", () => {
      expect(ok([multi(), q({ showWhen: { optionIndex: 2 } })]).success).toBe(true);
      expect(ok([choice(), q({ showWhen: { optionIndex: 1 } })]).success).toBe(true);
      expect(ok([multi(), q({ showWhen: { optionIndex: 3 } })]).success).toBe(false);
      expect(ok([q(), q({ showWhen: { optionIndex: 0 } })]).success).toBe(false);
      expect(ok([multi(), q({ showWhen: { optionIndex: -1 } })]).success).toBe(false);
      expect(ok([multi(), q({ showWhen: { optionIndex: 1.5 } })]).success).toBe(false);
    });

    it("{ answer: true } exige a anterior de sim ou nao", () => {
      expect(ok([q(), q({ showWhen: { answer: true } })]).success).toBe(true);
      expect(ok([q({ type: "SIM_NAO_DETALHE", detailLabel: "Qual?" }), q({ showWhen: { answer: true } })]).success).toBe(true);
      expect(ok([choice(), q({ showWhen: { answer: true } })]).success).toBe(false);
      expect(ok([q(), q({ showWhen: { answer: false } })]).success).toBe(false);
    });

    it("so olha a pergunta imediatamente anterior (o indice e da anterior, nao de outra)", () => {
      // A pergunta 3 aponta uma opcao que so existe na pergunta 1; a anterior (2) tem so 2 opcoes.
      expect(ok([multi(), choice(), q({ showWhen: { optionIndex: 2 } })]).success).toBe(false);
    });
  });

  it("erros apontam a posicao e nunca repetem o texto", () => {
    const secret = "CANARIO-SAUDE-7319";
    const result = ok([choice({ label: secret, options: opts(secret, secret) })]);
    expect(result.success).toBe(false);
    expect(JSON.stringify(result.error.issues)).not.toContain(secret);
  });
});

describe("corpo do modelo e tamanho", () => {
  it("titulo de 1 a 80, estrito", () => {
    const body = (title) => ({ title, questions: [q()] });
    expect(templateBodySchema.safeParse(body("T".repeat(80))).success).toBe(true);
    expect(templateBodySchema.safeParse(body("T".repeat(81))).success).toBe(false);
    expect(templateBodySchema.safeParse(body("  ")).success).toBe(false);
    expect(templateBodySchema.safeParse({ ...body("T"), version: 1 }).success).toBe(false);
  });

  it("serializeQuestions recusa JSON acima de 60.000 bytes", () => {
    const big = Array.from({ length: 40 }, () =>
      choice({ label: "x".repeat(200), options: opts(...Array.from({ length: 15 }, (_, i) => `${"y".repeat(78)}${String(i).padStart(2, "0")}`)) }),
    );
    expect(ok(big).success).toBe(true);
    expect(() => serializeQuestions(big)).toThrow(expect.objectContaining({ status: 422 }));
    expect(serializeQuestions([q()])).toBe(JSON.stringify([q()]));
    expect(LIMITS.jsonMaxBytes).toBe(60000);
  });

  it("parseStoredQuestions relê e revalida (JSON corrompido e erro)", () => {
    expect(parseStoredQuestions(JSON.stringify([q()]))).toEqual([q()]);
    expect(() => parseStoredQuestions("nao e json")).toThrow();
    expect(() => parseStoredQuestions(JSON.stringify([{ ...q(), type: "OUTRO" }]))).toThrow();
  });
});
