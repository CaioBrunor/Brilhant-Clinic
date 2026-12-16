import { z } from "zod";
import { parseWith } from "../../utils/validate.js";
import { FACE_REGION_KEYS, isFaceRegionKey } from "../faceRegions/faceRegions.catalog.js";

const idField = z.uuid();

// Maior total possivel: as 11 regioes no preco maximo (R$ 1.000.000,00 cada), em centavos.
const MAX_REGIONS_TOTAL_CENTS = FACE_REGION_KEYS.length * 100_000_000;

// Estrito: o pedido NUNCA traz preco (nem priceCents, nem valor por regiao). O servidor copia o
// preco dentro da transacao de reserva. `displayedTotalCents` (obrigatorio com regioes) e so o total
// que o site mostrou, para o servidor recusar (409) se os precos mudaram; nunca e gravado nem usado
// como preco.
const createSchema = z
  .strictObject({
    serviceId: idField,
    professionalId: idField,
    startsAt: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
    faceRegions: z
      .array(z.string().refine(isFaceRegionKey, { message: "Região desconhecida." }))
      .min(1)
      .max(FACE_REGION_KEYS.length)
      .refine((keys) => new Set(keys).size === keys.length, { message: "Região repetida." })
      .optional(),
    faceRegionsDeferred: z.boolean().optional(),
    // Inteiro >= 0, ou null quando nenhuma regiao escolhida tinha preco.
    displayedTotalCents: z.number().int().min(0).max(MAX_REGIONS_TOTAL_CENTS).nullable().optional(),
  })
  .superRefine((value, ctx) => {
    const issue = (path, message) => ctx.addIssue({ code: "custom", path: [path], message });
    if (value.faceRegions !== undefined && value.faceRegionsDeferred === true) {
      issue("faceRegionsDeferred", "Escolha as regiões ou decidir na consulta, não os dois.");
    }
    if (value.faceRegions !== undefined && value.displayedTotalCents === undefined) {
      issue("displayedTotalCents", "Informe o total que a tela mostrou.");
    }
    if (value.faceRegions === undefined && value.displayedTotalCents !== undefined) {
      issue("displayedTotalCents", "O total só vale junto com as regiões escolhidas.");
    }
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
