import { z } from "zod";
import { isValidDateString } from "../../utils/clinicTime.js";
import { parseWith } from "../../utils/validate.js";
import { monthField } from "../indicators/indicators.validator.js";
import {
  MAX_AMOUNT_CENTS,
  MAX_CATEGORY_CHARS,
  MAX_DESCRIPTION_CHARS,
  MAX_OCCURRED_ON,
  MESSAGES,
  MIN_OCCURRED_ON,
} from "./finance.policy.js";

const idField = z.uuid();
const dateField = z
  .string()
  .refine(isValidDateString, { message: "Data inválida (use AAAA-MM-DD)." })
  .refine((value) => value >= MIN_OCCURRED_ON && value <= MAX_OCCURRED_ON, {
    message: "Data fora do período aceito.",
  });
const kindField = z.enum(["INCOME", "EXPENSE"]);

// Valor em centavos, inteiro. Lancamento manual: de 1 a R$ 1 milhao. Ganho de consulta: aceita 0
// ("sem cobranca", por exemplo um retorno), para diferenciar de "valor ainda nao informado".
const manualAmount = z.number().int().min(1).max(MAX_AMOUNT_CENTS);
const appointmentAmount = z.number().int().min(0).max(MAX_AMOUNT_CENTS);

// Texto livre de uma linha: sem caracteres de controle. Nunca dado de saude nem de paciente (o
// formulario avisa).
const hasNoControlChars = (value) =>
  [...value].every((char) => {
    const code = char.codePointAt(0);
    return code > 0x1f && (code < 0x7f || code > 0x9f);
  });
const singleLine = (max) =>
  z
    .string()
    .max(max * 4)
    .refine(hasNoControlChars, { message: "O texto contém um caractere não permitido." })
    .transform((value) => value.trim())
    .pipe(z.string().max(max, "Texto longo demais."));
const category = singleLine(MAX_CATEGORY_CHARS).pipe(z.string().min(1, "Informe a categoria."));
// Vazio vira nulo (limpa a descricao).
const description = singleLine(MAX_DESCRIPTION_CHARS).transform((value) => (value === "" ? null : value));

// Todos os esquemas sao estritos: campo a mais (appointmentId, createdByStaffId...) da 422.

const createSchema = z
  .strictObject({
    kind: kindField,
    amountCents: manualAmount,
    occurredOn: dateField,
    category,
    description: description.optional(),
    marketing: z.boolean().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.marketing === true && value.kind !== "EXPENSE") {
      ctx.addIssue({ code: "custom", path: ["marketing"], message: MESSAGES.marketingOnlyExpense });
    }
  });

const patchSchema = z
  .strictObject({
    kind: kindField.optional(),
    amountCents: manualAmount.optional(),
    occurredOn: dateField.optional(),
    category: category.optional(),
    description: description.nullable().optional(),
    marketing: z.boolean().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Informe ao menos um campo." });

const incomeSchema = z.strictObject({
  amountCents: appointmentAmount,
  occurredOn: dateField.optional(),
});

// Cursor opaco: base64url de "<posicao>|<id>" (data para os lancamentos, instante ISO para as
// consultas).
function cursorOf(isPosition) {
  return z
    .string()
    .max(120)
    .transform((value, ctx) => {
      const [position, id, extra] = Buffer.from(value, "base64url").toString("utf8").split("|");
      if (extra !== undefined || !isPosition(position) || !idField.safeParse(id).success) {
        ctx.addIssue({ code: "custom", message: "Cursor inválido." });
        return z.NEVER;
      }
      return { position, id };
    });
}
const isDate = (value) => typeof value === "string" && isValidDateString(value);
const isInstant = (value) => typeof value === "string" && !Number.isNaN(new Date(value).getTime());

// `expenseType` (FIXED = gerado por gasto fixo, VARIABLE = os demais) so combina com gastos: sem
// `kind` ou com EXPENSE. Com INCOME e 422.
const entriesQuerySchema = z
  .strictObject({
    month: monthField,
    kind: kindField.optional(),
    expenseType: z.enum(["FIXED", "VARIABLE"]).optional(),
    cursor: cursorOf(isDate).optional(),
  })
  .superRefine((value, ctx) => {
    if (value.expenseType !== undefined && value.kind === "INCOME") {
      ctx.addIssue({ code: "custom", path: ["expenseType"], message: MESSAGES.expenseTypeOnlyExpense });
    }
  });
const missingQuerySchema = z.strictObject({
  month: monthField.optional(),
  cursor: cursorOf(isInstant).optional(),
});
// Gasto fixo (17.3). Estritos: o mes de inicio nao se edita (campo a mais = 422) e nenhum campo de
// lancamento gerado (fixedExpenseId, fixedMonth) entra por aqui. Dia do mes inteiro de 1 a 31; valor
// inteiro de 1 centavo a R$ 1 milhao (o banco nao tem CHECK: esta e a conferencia).
const fixedAmount = z.number().int().min(1).max(MAX_AMOUNT_CENTS);
const dayOfMonth = z.number().int().min(1).max(31);
const monthLimit = monthField.refine((value) => value >= "2000-01" && value <= "2100-12", {
  message: "Mês fora do período aceito.",
});

const createFixedSchema = z.strictObject({
  category,
  description: description.optional(),
  amountCents: fixedAmount,
  dayOfMonth,
  startMonth: monthLimit.optional(),
  endMonth: monthLimit.optional(),
  marketing: z.boolean().optional(),
});

const patchFixedSchema = z
  .strictObject({
    category: category.optional(),
    description: description.nullable().optional(),
    amountCents: fixedAmount.optional(),
    dayOfMonth: dayOfMonth.optional(),
    marketing: z.boolean().optional(),
    endMonth: monthLimit.nullable().optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Informe ao menos um campo." });

// Mes opcional: sem ele, o service usa o mes atual da clinica.
const dashboardQuerySchema = z.strictObject({ month: monthField.optional() });
const idParamSchema = z.strictObject({ id: idField });

export const encodeCursor = (position, id) => Buffer.from(`${position}|${id}`, "utf8").toString("base64url");

export const parseCreateEntry = (body) => parseWith(createSchema, body ?? {});
export const parsePatchEntry = (body) => parseWith(patchSchema, body ?? {});
export const parseCreateFixedExpense = (body) => parseWith(createFixedSchema, body ?? {});
export const parsePatchFixedExpense = (body) => parseWith(patchFixedSchema, body ?? {});
export const parseIncome = (body) => parseWith(incomeSchema, body ?? {});
export const parseEntriesQuery = (query) => parseWith(entriesQuerySchema, query ?? {});
export const parseMissingQuery = (query) => parseWith(missingQuerySchema, query ?? {});
export const parseDashboardQuery = (query) => parseWith(dashboardQuerySchema, query ?? {});
export const parseIdParam = (params) => parseWith(idParamSchema, params ?? {}).id;
