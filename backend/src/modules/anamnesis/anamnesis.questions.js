import { z } from "zod";
import { validationError } from "../../utils/validate.js";
import { cleanText, foldForCompare } from "./anamnesis.text.js";

// Modelo de anamnese: titulo e perguntas (docs/painel-administrativo.md, 17.5). Os mesmos esquemas
// servem a escrita (entrada do cliente) e a releitura (do banco e da ficha decifrada): o que sai do
// banco nunca e confiado so porque foi o servidor que gravou.

export const QUESTION_TYPES = Object.freeze([
  "SIM_NAO",
  "SIM_NAO_DETALHE",
  "TEXTO_CURTO",
  "TEXTO_LONGO",
  "ESCOLHA_UNICA",
  "MULTIPLA_ESCOLHA",
]);
export const isChoiceType = (type) => type === "ESCOLHA_UNICA" || type === "MULTIPLA_ESCOLHA";
export const isYesNoType = (type) => type === "SIM_NAO" || type === "SIM_NAO_DETALHE";

export const LIMITS = Object.freeze({
  titleMax: 80,
  questionsMin: 1,
  questionsMax: 40,
  labelMax: 200,
  detailLabelMax: 60,
  optionsMin: 2,
  optionsMax: 15,
  optionMax: 80,
  jsonMaxBytes: 60_000,
  shortAnswerMax: 200,
  longAnswerMax: 1000,
  detailAnswerMax: 200,
});

// Texto de uma linha: limpo (direcao e largura zero removidas, NFC), 1 a `max` caracteres.
// Nunca ecoa o valor na mensagem.
const text = (max) =>
  z
    .string()
    .max(max * 4)
    .transform((value, ctx) => {
      const cleaned = cleanText(value);
      if (cleaned === false) {
        ctx.addIssue({ code: "custom", message: "O texto contém um caractere não permitido." });
        return z.NEVER;
      }
      if (cleaned === null) {
        ctx.addIssue({ code: "custom", message: "Informe o texto." });
        return z.NEVER;
      }
      if (cleaned.length > max) {
        ctx.addIssue({ code: "custom", message: `No máximo ${max} caracteres.` });
        return z.NEVER;
      }
      return cleaned;
    });

export const titleSchema = text(LIMITS.titleMax);

const optionSchema = z.strictObject({ label: text(LIMITS.optionMax), exclusive: z.boolean() });

const showWhenSchema = z
  .union([
    z.strictObject({ optionIndex: z.number().int().min(0).max(LIMITS.optionsMax - 1) }),
    z.strictObject({ answer: z.literal(true) }),
  ])
  .nullable();

const questionSchema = z.strictObject({
  label: text(LIMITS.labelMax),
  type: z.enum(QUESTION_TYPES),
  detailLabel: text(LIMITS.detailLabelMax).nullable(),
  required: z.boolean(),
  options: z.array(optionSchema).max(LIMITS.optionsMax),
  showWhen: showWhenSchema,
});

// Regras entre campos e entre perguntas. Os erros apontam o caminho (posicao), nunca o texto.
function checkQuestions(questions, ctx) {
  const issue = (path, message) => ctx.addIssue({ code: "custom", path, message });

  questions.forEach((question, index) => {
    const choice = isChoiceType(question.type);

    if (question.type === "SIM_NAO_DETALHE") {
      if (question.detailLabel === null) issue([index, "detailLabel"], "Informe o rótulo do detalhe.");
    } else if (question.detailLabel !== null) {
      issue([index, "detailLabel"], "Só a pergunta com detalhe leva rótulo de detalhe.");
    }

    if (choice) {
      if (question.options.length < LIMITS.optionsMin) {
        issue([index, "options"], `Informe ao menos ${LIMITS.optionsMin} opções.`);
      }
      const seen = new Set();
      question.options.forEach((option, optionIndex) => {
        const folded = foldForCompare(option.label);
        if (seen.has(folded)) issue([index, "options", optionIndex, "label"], "Opção repetida.");
        seen.add(folded);
        if (option.exclusive && question.type !== "MULTIPLA_ESCOLHA") {
          issue([index, "options", optionIndex, "exclusive"], "Só a múltipla escolha tem opção exclusiva.");
        }
      });
    } else if (question.options.length > 0) {
      issue([index, "options"], "Só pergunta de escolha leva opções.");
    }

    const { showWhen } = question;
    if (showWhen === null) return;
    const previous = questions[index - 1];
    if (!previous) return issue([index, "showWhen"], "A primeira pergunta não depende de outra.");
    if ("optionIndex" in showWhen) {
      if (!isChoiceType(previous.type) || showWhen.optionIndex >= previous.options.length) {
        issue([index, "showWhen"], "A condição aponta uma opção que não existe na pergunta anterior.");
      }
    } else if (!isYesNoType(previous.type)) {
      issue([index, "showWhen"], "Só a pergunta anterior de sim ou não pode ter condição de resposta.");
    }
  });
}

export const questionsSchema = z
  .array(questionSchema)
  .min(LIMITS.questionsMin)
  .max(LIMITS.questionsMax)
  .superRefine(checkQuestions);

// Entrada de criar e de editar um modelo (sem a versao, que e do PUT).
export const templateBodySchema = z.strictObject({ title: titleSchema, questions: questionsSchema });

// Limite de tamanho do JSON gravado (TEXT): 60.000 bytes. Devolve o JSON pronto para gravar.
export function serializeQuestions(questions) {
  const json = JSON.stringify(questions);
  if (Buffer.byteLength(json, "utf8") > LIMITS.jsonMaxBytes) {
    throw validationError("questions", "O modelo ficou grande demais. Reduza as perguntas ou as opções.");
  }
  return json;
}

// Relê o JSON de um modelo ou de uma ficha. Qualquer divergencia e erro interno (500 generico, sem
// o conteudo no log): dado que o servidor gravou e nao passa mais no esquema esta corrompido.
export const parseStoredQuestions = (json) => questionsSchema.parse(JSON.parse(json));
