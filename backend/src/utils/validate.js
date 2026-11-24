import { AppError } from "./errors.js";

const GENERIC_MESSAGES = {
  invalid_type: "Campo obrigatório ou com tipo inválido.",
  invalid_format: "Formato inválido.",
  too_small: "Valor curto demais.",
  too_big: "Valor longo demais.",
  unrecognized_keys: "Campo não permitido.",
};

// Erro 422 no formato padrao, para regra que so o service consegue conferir (depende de dado
// do banco). Nunca passe o valor enviado na mensagem.
export function validationError(field, message) {
  return new AppError(422, "VALIDATION_ERROR", "Dados inválidos.", {
    details: [{ field, message }],
  });
}

// Valida com Zod e, se falhar, lanca 422 com campo e regra violada. Nunca ecoa o valor enviado.
export function parseWith(schema, input) {
  const result = schema.safeParse(input);
  if (result.success) return result.data;

  const details = result.error.issues.map((issue) => ({
    field: issue.path.length > 0 ? issue.path.join(".") : null,
    message:
      issue.code === "custom"
        ? issue.message
        : (GENERIC_MESSAGES[issue.code] ?? "Valor inválido."),
  }));
  throw new AppError(422, "VALIDATION_ERROR", "Dados inválidos.", { details });
}
