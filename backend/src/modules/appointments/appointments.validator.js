import { z } from "zod";
import { parseWith } from "../../utils/validate.js";

const idField = z.uuid();

const createSchema = z.strictObject({
  serviceId: idField,
  professionalId: idField,
  startsAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
});

// Cursor opaco: base64url de "<startsAt ISO>|<id>". Qualquer outra coisa e 422.
const cursorField = z
  .string()
  .max(120)
  .transform((value, ctx) => {
    const [iso, id, extra] = Buffer.from(value, "base64url").toString("utf8").split("|");
    const startsAt = new Date(iso);
    if (extra !== undefined || Number.isNaN(startsAt.getTime()) || !idField.safeParse(id).success) {
      ctx.addIssue({ code: "custom", message: "Cursor inválido." });
      return z.NEVER;
    }
    return { startsAt, id };
  });

const listSchema = z.object({
  scope: z.enum(["upcoming", "history"]),
  cursor: cursorField.optional(),
});

const idParamSchema = z.object({ id: idField });

export const encodeCursor = ({ startsAt, id }) =>
  Buffer.from(`${startsAt.toISOString()}|${id}`, "utf8").toString("base64url");

export const parseCreateInput = (body) => parseWith(createSchema, body ?? {});
export const parseListQuery = (query) => parseWith(listSchema, query ?? {});
export const parseIdParam = (params) => parseWith(idParamSchema, params ?? {}).id;
