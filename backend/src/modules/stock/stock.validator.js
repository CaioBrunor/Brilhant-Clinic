import { z } from "zod";
import { parseWith } from "../../utils/validate.js";
import {
  CORRECTION_REASONS,
  MAX_PER_APPOINTMENT,
  MAX_QUANTITY,
  MAX_UNIT_PRICE_CENTS,
  MAX_USAGES_PER_ITEM,
  STOCK_UNITS,
} from "./stock.policy.js";

export const MAX_ITEM_NAME_CHARS = 80;

const idField = z.uuid();

// Nome de uma linha, digitado pela clinica (o sistema nao sugere itens): 1 a 80 caracteres, sem
// caracteres de controle.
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

const unitField = z.enum(STOCK_UNITS);
// Quantidade inteira de 0 a 99.999 (a reposicao exige ao menos 1).
const quantityField = z.number().int().min(0).max(MAX_QUANTITY);
// Valor unitario em centavos. Quem pode informar (finance.manage) e conferido no service.
const unitPriceField = z.number().int().min(1).max(MAX_UNIT_PRICE_CENTS);

// Procedimentos em que o produto e usado: o conjunto inteiro, sem repetir.
const usageField = z
  .array(
    z.strictObject({
      serviceId: idField,
      perAppointment: z.number().int().min(1).max(MAX_PER_APPOINTMENT),
    }),
  )
  .max(MAX_USAGES_PER_ITEM)
  .refine((usage) => new Set(usage.map((entry) => entry.serviceId)).size === usage.length, {
    message: "Procedimento repetido.",
  });

// Todos os esquemas sao estritos: campo a mais da 422 (inclusive `quantity` na edicao: a quantidade
// so muda por reposicao ou correcao, para tudo ficar no historico).
const createSchema = z.strictObject({
  name: nameField,
  unit: unitField.optional(),
  quantity: quantityField,
  unitPriceCents: unitPriceField.optional(),
  usage: usageField.optional(),
});
const patchSchema = z
  .strictObject({
    name: nameField.optional(),
    unit: unitField.optional(),
    unitPriceCents: unitPriceField.nullable().optional(),
    usage: usageField.optional(),
    active: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Informe ao menos um campo." });
const restockSchema = z.strictObject({
  quantity: z.number().int().min(1).max(MAX_QUANTITY),
  unitPriceCents: unitPriceField.optional(),
});
const correctionSchema = z.strictObject({
  quantity: quantityField,
  expectedQuantity: quantityField,
  reason: z.enum(CORRECTION_REASONS),
});
const listSchema = z.strictObject({
  includeInactive: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
});
const idParamSchema = z.strictObject({ id: idField });

export const parseCreateItem = (body) => parseWith(createSchema, body ?? {});
export const parsePatchItem = (body) => parseWith(patchSchema, body ?? {});
export const parseRestock = (body) => parseWith(restockSchema, body ?? {});
export const parseCorrection = (body) => parseWith(correctionSchema, body ?? {});
export const parseListQuery = (query) => parseWith(listSchema, query ?? {});
export const parseIdParam = (params) => parseWith(idParamSchema, params ?? {}).id;
