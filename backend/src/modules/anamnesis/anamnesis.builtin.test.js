import { describe, expect, it } from "vitest";
import { BUILTIN_TEMPLATES } from "./anamnesis.builtin.js";
import { questionsSchema, serializeQuestions, titleSchema } from "./anamnesis.questions.js";

const byKey = (key) => BUILTIN_TEMPLATES.find((template) => template.builtinKey === key);

describe("modelos prontos", () => {
  it("sao dois: odontologia (20 perguntas) e harmonizacao facial (18)", () => {
    expect(BUILTIN_TEMPLATES.map((t) => [t.builtinKey, t.title, t.questions.length])).toEqual([
      ["odontologia", "Odontologia", 20],
      ["harmonizacao-facial", "Harmonização facial", 18],
    ]);
  });

  it.each(["odontologia", "harmonizacao-facial"])("%s passa no esquema e cabe nos 60.000 bytes", (key) => {
    const { title, questions } = byKey(key);
    expect(titleSchema.safeParse(title).data).toBe(title);
    const parsed = questionsSchema.safeParse(questions);
    expect(parsed.success).toBe(true);
    expect(parsed.data).toEqual(questions); // o esquema nao muda nada: ja esta limpo
    expect(serializeQuestions(questions).length).toBeLessThan(20000);
  });

  it.each(["odontologia", "harmonizacao-facial"])("%s: pergunta 3 condicional a 'Outra' da pergunta 2", (key) => {
    const { questions } = byKey(key);
    const other = questions[1].options.findIndex((option) => option.label === "Outra");
    expect(other).toBeGreaterThan(-1);
    expect(questions[2].showWhen).toEqual({ optionIndex: other });
    expect(questions.filter((question, index) => index !== 2 && question.showWhen !== null)).toEqual([]);
  });

  it("as opcoes exclusivas sao so Nenhuma, Nao se aplica e (harmonizacao) Ainda nao sei", () => {
    const exclusive = (key) =>
      byKey(key).questions.flatMap((question, index) =>
        question.options.filter((option) => option.exclusive).map((option) => [index + 1, option.label]),
      );
    expect(exclusive("odontologia")).toEqual([[2, "Nenhuma"], [8, "Não se aplica"]]);
    expect(exclusive("harmonizacao-facial")).toEqual([[2, "Nenhuma"], [8, "Não se aplica"], [15, "Ainda não sei"]]);
  });

  it("detailLabel nulo fora de SIM_NAO_DETALHE e options vazias fora das de escolha", () => {
    for (const { questions } of BUILTIN_TEMPLATES) {
      for (const question of questions) {
        if (question.type !== "SIM_NAO_DETALHE") expect(question.detailLabel).toBeNull();
        if (!["ESCOLHA_UNICA", "MULTIPLA_ESCOLHA"].includes(question.type)) expect(question.options).toEqual([]);
      }
    }
  });
});
