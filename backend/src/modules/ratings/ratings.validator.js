import { z } from "zod";
import { parseWith } from "../../utils/validate.js";

// Inteiro de 0 a 10. Campo a mais (texto, comentario...) da 422: nao existe texto livre.
const ratingSchema = z.strictObject({ score: z.number().int().min(0).max(10) });
const idParamSchema = z.strictObject({ id: z.uuid() });

export const parseRatingInput = (body) => parseWith(ratingSchema, body ?? {});
export const parseIdParam = (params) => parseWith(idParamSchema, params ?? {}).id;
