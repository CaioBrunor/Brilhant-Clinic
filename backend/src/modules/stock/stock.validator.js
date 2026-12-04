import { z } from "zod";
import { parseWith } from "../../utils/validate.js";

export const MAX_ITEM_NAME_CHARS = 80;

const idField = z.uuid();

// Nome de uma linha, digitado pela clinica (o sistema nao sugere itens): 1 a 80 caracteres, sem
// caracteres de controle. Nunca ha valor, quantidade, lote nem fornecedor.
const hasNoControlChars = (value) =>
  [...value].every((char) => {
    const code = char.codePointAt(0);
    return code > 0x1f && (code < 0x7f || code > 0x9f);
  });
const nameField = z
  .string()
  .max(MAX_ITEM_NAME_CHARS * 4)
  .refine(hasNoControlChars, { message: "O texto contém um caractere não permitido." })
  .transform((value) => value.trim())
  .pipe(z.string().min(1, "Informe o nome.").max(MAX_ITEM_NAME_CHARS, "Nome longo demais."));

// Todos os esquemas sao estritos: campo a mais (valor, quantidade...) da 422.
const createSchema = z.strictObject({ name: nameField });
const patchSchema = z
  .strictObject({ name: nameField.optional(), active: z.boolean().optional() })
  .refine((value) => Object.keys(value).length > 0, { message: "Informe o nome ou se o item está ativo." });
const eventSchema = z.strictObject({ kind: z.enum(["RAN_OUT", "RESTOCKED"]) });
const listSchema = z.strictObject({
  includeInactive: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
});
const idParamSchema = z.strictObject({ id: idField });

export const parseCreateItem = (body) => parseWith(createSchema, body ?? {});
export const parsePatchItem = (body) => parseWith(patchSchema, body ?? {});
export const parseEvent = (body) => parseWith(eventSchema, body ?? {});
export const parseListQuery = (query) => parseWith(listSchema, query ?? {});
export const parseIdParam = (params) => parseWith(idParamSchema, params ?? {}).id;
