import { z } from "zod";
import { daysBetween, isValidDateString } from "../../utils/clinicTime.js";
import { parseWith } from "../../utils/validate.js";

const MAX_RANGE_DAYS = 366;

const dateField = z.string().refine(isValidDateString, { message: "Data inválida (use AAAA-MM-DD)." });
const cursorField = z
  .string()
  .max(120)
  .transform((value, ctx) => {
    const [iso, id, extra] = Buffer.from(value, "base64url").toString("utf8").split("|");
    if (extra !== undefined || Number.isNaN(new Date(iso).getTime()) || !z.uuid().safeParse(id).success) {
      ctx.addIssue({ code: "custom", message: "Cursor inválido." });
      return z.NEVER;
    }
    return { createdAt: new Date(iso), id };
  });

// `from` e `to` sao dias locais da clinica, INCLUSIVE (como nas demais rotas do painel). Estrito.
const querySchema = z
  .strictObject({ from: dateField, to: dateField, cursor: cursorField.optional() })
  .superRefine((value, ctx) => {
    if (!isValidDateString(value.from) || !isValidDateString(value.to)) return;
    const days = daysBetween(value.from, value.to) + 1;
    if (days < 1) ctx.addIssue({ code: "custom", path: ["to"], message: "A data final vem antes da inicial." });
    else if (days > MAX_RANGE_DAYS) {
      ctx.addIssue({ code: "custom", path: ["to"], message: `O período pode ter no máximo ${MAX_RANGE_DAYS} dias.` });
    }
  });

export const parseAuditQuery = (query) => parseWith(querySchema, query ?? {});
