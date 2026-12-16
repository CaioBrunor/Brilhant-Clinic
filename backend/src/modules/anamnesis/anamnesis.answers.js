import { AppError } from "../../utils/errors.js";
import { LIMITS, isChoiceType } from "./anamnesis.questions.js";
import { cleanText } from "./anamnesis.text.js";

// Respostas de uma ficha (docs/painel-administrativo.md, 17.5): uma por pergunta, na ordem das
// perguntas. Sem resposta = null. `questions` e SEMPRE a copia do servidor (a do modelo ao criar, a
// da ficha ao editar), nunca algo vindo do cliente.

const OK = Symbol("ok");
const invalid = (message) => ({ error: message });
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const hasOnlyKeys = (value, keys) => Object.keys(value).every((key) => keys.includes(key));

// Texto livre de uma resposta: limpo, 1 a `max`. Vazio vira null.
function textAnswer(value, { max, multiline }) {
  const cleaned = cleanText(value, { multiline });
  if (cleaned === false) return invalid("Resposta inválida.");
  if (cleaned !== null && cleaned.length > max) return invalid("Resposta longa demais.");
  return { [OK]: cleaned };
}

function indexValid(value, question) {
  return Number.isInteger(value) && value >= 0 && value < question.options.length;
}

// Normaliza UMA resposta (nao nula) conforme o tipo. Devolve { [OK]: valor } ou { error }.
const NORMALIZERS = {
  SIM_NAO(raw) {
    if (!isRecord(raw) || !hasOnlyKeys(raw, ["value"]) || typeof raw.value !== "boolean") {
      return invalid("Resposta inválida.");
    }
    return { [OK]: { value: raw.value } };
  },

  SIM_NAO_DETALHE(raw) {
    if (!isRecord(raw) || !hasOnlyKeys(raw, ["value", "detail"]) || typeof raw.value !== "boolean") {
      return invalid("Resposta inválida.");
    }
    if (raw.detail === undefined || raw.detail === null) return { [OK]: { value: raw.value, detail: null } };
    const detail = textAnswer(raw.detail, { max: LIMITS.detailAnswerMax, multiline: false });
    if (detail.error) return detail;
    if (detail[OK] !== null && raw.value !== true) return invalid("O detalhe só vale com a resposta Sim.");
    return { [OK]: { value: raw.value, detail: detail[OK] } };
  },

  TEXTO_CURTO: (raw) => textAnswer(raw, { max: LIMITS.shortAnswerMax, multiline: false }),
  TEXTO_LONGO: (raw) => textAnswer(raw, { max: LIMITS.longAnswerMax, multiline: true }),

  ESCOLHA_UNICA(raw, question) {
    return indexValid(raw, question) ? { [OK]: raw } : invalid("Resposta inválida.");
  },

  MULTIPLA_ESCOLHA(raw, question) {
    if (!Array.isArray(raw) || raw.length > question.options.length) return invalid("Resposta inválida.");
    if (!raw.every((index) => indexValid(index, question))) return invalid("Resposta inválida.");
    if (new Set(raw).size !== raw.length) return invalid("Resposta inválida.");
    if (raw.some((index) => question.options[index].exclusive) && raw.length > 1) {
      return invalid("Uma opção exclusiva não pode ser marcada junto com outras.");
    }
    return { [OK]: raw.length === 0 ? null : [...raw].sort((a, b) => a - b) };
  },
};

// A condicao da pergunta foi cumprida pela resposta (ja normalizada) da anterior?
function isConditionMet(showWhen, previousQuestion, previousAnswer) {
  if (showWhen === null) return true;
  if (previousAnswer === null || previousAnswer === undefined) return false;
  if ("answer" in showWhen) return previousAnswer.value === true;
  if (previousQuestion.type === "ESCOLHA_UNICA") return previousAnswer === showWhen.optionIndex;
  return isChoiceType(previousQuestion.type) && previousAnswer.includes(showWhen.optionIndex);
}

// Confere e normaliza as respostas. Devolve a lista normalizada (mesmo tamanho e ordem) ou lanca 422
// com as POSICOES das perguntas problematicas (`answers.<n>`), nunca o texto enviado.
export function validateAnswers(questions, answers) {
  const reject = (details) =>
    new AppError(422, "VALIDATION_ERROR", "Dados inválidos.", { details });

  if (!Array.isArray(answers) || answers.length !== questions.length) {
    throw reject([{ field: "answers", message: "Envie uma resposta (ou null) para cada pergunta." }]);
  }

  const normalized = [];
  const details = [];
  questions.forEach((question, index) => {
    const raw = answers[index];
    const field = `answers.${index}`;
    const visible = isConditionMet(question.showWhen, questions[index - 1], normalized[index - 1]);

    if (!visible) {
      // Escondida nunca e obrigatoria e nao leva resposta.
      if (raw !== null) details.push({ field, message: "Esta pergunta está escondida e não leva resposta." });
      normalized.push(null);
      return;
    }

    if (raw === null || raw === undefined) {
      if (question.required) details.push({ field, message: "Resposta obrigatória." });
      normalized.push(null);
      return;
    }

    const result = NORMALIZERS[question.type](raw, question);
    if (result.error) {
      details.push({ field, message: result.error });
      normalized.push(null);
      return;
    }
    const value = result[OK];
    if (value === null && question.required) details.push({ field, message: "Resposta obrigatória." });
    normalized.push(value);
  });

  if (details.length > 0) throw reject(details);
  return normalized;
}
