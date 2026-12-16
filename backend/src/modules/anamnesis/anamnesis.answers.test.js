import { describe, expect, it } from "vitest";
import { validateAnswers } from "./anamnesis.answers.js";

const q = (overrides = {}) => ({
  label: "P?",
  type: "SIM_NAO",
  detailLabel: null,
  required: false,
  options: [],
  showWhen: null,
  ...overrides,
});
const opts = (...labels) => labels.map((label) => ({ label, exclusive: label === "Nenhuma" }));
const single = (o = {}) => q({ type: "ESCOLHA_UNICA", options: opts("A", "B", "C"), ...o });
const multi = (o = {}) => q({ type: "MULTIPLA_ESCOLHA", options: opts("A", "B", "Nenhuma"), ...o });
const detail = (o = {}) => q({ type: "SIM_NAO_DETALHE", detailLabel: "Qual?", ...o });
const short = (o = {}) => q({ type: "TEXTO_CURTO", ...o });
const long = (o = {}) => q({ type: "TEXTO_LONGO", ...o });

const run = (questions, answers) => validateAnswers(questions, answers);
const failure = (questions, answers) => {
  try {
    validateAnswers(questions, answers);
  } catch (error) {
    return error;
  }
  throw new Error("nao falhou");
};
const fields = (error) => error.details.map((item) => item.field);

describe("validateAnswers", () => {
  it("normaliza cada tipo", () => {
    const questions = [q(), detail(), short(), long(), single(), multi()];
    const result = run(questions, [
      { value: false },
      { value: true, detail: "  Dor  " },
      "  curta  ",
      "linha1\r\nlinha2",
      2,
      [1, 0],
    ]);
    expect(result).toEqual([
      { value: false },
      { value: true, detail: "Dor" },
      "curta",
      "linha1\nlinha2",
      2,
      [0, 1],
    ]);
  });

  it("sem resposta e null; vazio vira null; lista vazia vira null", () => {
    const questions = [q(), detail(), short(), long(), single(), multi()];
    expect(run(questions, [null, null, "   ", "", null, []])).toEqual([null, null, null, null, null, null]);
  });

  it("o tamanho precisa ser o das perguntas", () => {
    expect(failure([q(), q()], [null]).details[0].field).toBe("answers");
    expect(failure([q()], [null, null]).status).toBe(422);
    expect(failure([q()], "x").status).toBe(422);
    expect(failure([q()], undefined).status).toBe(422);
  });

  it("obrigatoria visivel sem resposta, ou lista vazia: 422 com as POSICOES, nunca o texto", () => {
    const questions = [short({ required: true }), multi({ required: true }), q({ required: true }), long({ required: true })];
    const error = failure(questions, ["   ", [], null, "CANARIO-SAUDE-7319"].map((v, i) => (i === 3 ? v : v)));
    expect(error.status).toBe(422);
    expect(fields(error)).toEqual(["answers.0", "answers.1", "answers.2"]);
    expect(JSON.stringify(error.details)).not.toContain("CANARIO");
  });

  it("detalhe so com Sim, ate 200, e opcional", () => {
    expect(run([detail()], [{ value: true }])).toEqual([{ value: true, detail: null }]);
    expect(run([detail()], [{ value: false }])).toEqual([{ value: false, detail: null }]);
    expect(run([detail()], [{ value: false, detail: null }])).toEqual([{ value: false, detail: null }]);
    expect(fields(failure([detail()], [{ value: false, detail: "algo" }]))).toEqual(["answers.0"]);
    expect(fields(failure([detail()], [{ value: true, detail: "a".repeat(201) }]))).toEqual(["answers.0"]);
    expect(run([detail()], [{ value: true, detail: "a".repeat(200) }])[0].detail).toHaveLength(200);
    expect(run([detail()], [{ value: false, detail: "  " }])).toEqual([{ value: false, detail: null }]);
  });

  it("limites de texto: curto ate 200 numa linha; longo ate 1000 com quebras", () => {
    expect(run([short()], ["a".repeat(200)])[0]).toHaveLength(200);
    expect(fields(failure([short()], ["a".repeat(201)]))).toEqual(["answers.0"]);
    expect(fields(failure([short()], ["a\nb"]))).toEqual(["answers.0"]);
    expect(run([long()], ["a\nb"])).toEqual(["a\nb"]);
    expect(run([long()], ["a".repeat(1000)])[0]).toHaveLength(1000);
    expect(fields(failure([long()], ["a".repeat(1001)]))).toEqual(["answers.0"]);
  });

  it("controle de direcao e largura zero saem ANTES do limite", () => {
    expect(run([short()], ["a\u202Eb\u200B"])).toEqual(["ab"]);
    expect(run([short()], [`${"a".repeat(200)}\u200B\u200B`])[0]).toHaveLength(200);
  });

  it("indice fora do intervalo, fracionado, negativo ou de tipo errado: 422", () => {
    for (const bad of [3, -1, 1.5, "1", true, [0]]) {
      expect(fields(failure([single()], [bad]))).toEqual(["answers.0"]);
    }
    for (const bad of [[3], [-1], [0, 0], "0", 0, [0, 1, 2, 2]]) {
      expect(fields(failure([multi()], [bad]))).toEqual(["answers.0"]);
    }
  });

  it("formato errado de sim/nao e campo a mais: 422", () => {
    for (const bad of [true, "sim", { value: "true" }, { value: true, extra: 1 }, {}, []]) {
      expect(fields(failure([q()], [bad]))).toEqual(["answers.0"]);
    }
    expect(fields(failure([detail()], [{ value: true, detail: 5 }]))).toEqual(["answers.0"]);
  });

  it("opcao exclusiva marcada junto com outra: 422; sozinha passa", () => {
    expect(run([multi()], [[2]])).toEqual([[2]]);
    expect(fields(failure([multi()], [[0, 2]]))).toEqual(["answers.0"]);
  });

  describe("condicional", () => {
    const conditionalOnOption = [multi(), short({ showWhen: { optionIndex: 1 } , required: true })];
    const conditionalOnYes = [q(), short({ showWhen: { answer: true }, required: true })];

    it("escondida: nao e obrigatoria e precisa vir null; preenchida da 422", () => {
      expect(run(conditionalOnOption, [[0], null])).toEqual([[0], null]);
      expect(fields(failure(conditionalOnOption, [[0], "algo"]))).toEqual(["answers.1"]);
      expect(run(conditionalOnYes, [{ value: false }, null])).toEqual([{ value: false }, null]);
      expect(fields(failure(conditionalOnYes, [{ value: false }, "algo"]))).toEqual(["answers.1"]);
      expect(fields(failure(conditionalOnYes, [null, "algo"]))).toEqual(["answers.1"]);
    });

    it("visivel passa a ser obrigatoria quando a condicao e cumprida", () => {
      expect(fields(failure(conditionalOnOption, [[1], null]))).toEqual(["answers.1"]);
      expect(run(conditionalOnOption, [[0, 1], "Outra"])).toEqual([[0, 1], "Outra"]);
      expect(fields(failure(conditionalOnYes, [{ value: true }, null]))).toEqual(["answers.1"]);
      expect(run(conditionalOnYes, [{ value: true }, "ok"])).toEqual([{ value: true }, "ok"]);
    });

    it("condicao sobre escolha unica", () => {
      const questions = [single(), short({ showWhen: { optionIndex: 2 } })];
      expect(run(questions, [2, "x"])).toEqual([2, "x"]);
      expect(fields(failure(questions, [1, "x"]))).toEqual(["answers.1"]);
    });

    it("uma pergunta escondida esconde a seguinte que depende dela", () => {
      const questions = [q(), q({ showWhen: { answer: true } }), q({ showWhen: { answer: true }, required: true })];
      expect(run(questions, [{ value: false }, null, null])).toEqual([{ value: false }, null, null]);
    });
  });
});
