import { z } from "zod";
import { parseWith } from "../../utils/validate.js";

// Mes "AAAA-MM". Reaproveitado pelo dashboard de vendas (modulo finance).
export const monthField = z
  .string()
  .refine((value) => /^\d{4}-(0[1-9]|1[0-2])$/.test(value), { message: "Mês inválido (use AAAA-MM)." });

// Esquema estrito: so `month` (AAAA-MM); qualquer outro parametro da 422.
const querySchema = z.strictObject({ month: monthField });

export const parseQuery = (query) => parseWith(querySchema, query ?? {});
