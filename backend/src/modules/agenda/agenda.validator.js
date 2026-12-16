import { z } from "zod";
import { daysBetween, isValidDateString } from "../../utils/clinicTime.js";
import { normalizePhoneBR } from "../../utils/phone.js";
import { parseWith } from "../../utils/validate.js";
import { FACE_REGION_KEYS, isFaceRegionKey } from "../faceRegions/faceRegions.catalog.js";
import {
  MAX_AGENDA_RANGE_DAYS,
  MAX_BLOCKS_RANGE_DAYS,
  MAX_BLOCK_DAYS,
  MAX_BLOCK_REASON_CHARS,
  MAX_GUEST_NAME_CHARS,
  OFFSITE_STEP_MINUTES,
} from "./agenda.policy.js";

const STATUSES = [
  "REQUESTED",
  "PENDING_APPROVAL",
  "CONFIRMED",
  "COMPLETED",
  "NO_SHOW",
  "CANCELLED",
  "DECLINED",
];

const idField = z.uuid();
const dateField = z.string().refine(isValidDateString, { message: "Data inválida (use AAAA-MM-DD)." });
// HH:MM em multiplos de 15 minutos.
const timeField = z
  .string()
  .refine((value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value), { message: "Hora inválida (use HH:MM)." })
  .refine((value) => Number(value.slice(3)) % OFFSITE_STEP_MINUTES === 0, {
    message: `A hora deve ser múltipla de ${OFFSITE_STEP_MINUTES} minutos.`,
  });
export const minutesOf = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

// Texto livre de uma linha: sem caracteres de controle (nem quebra de linha).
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

// Todos os esquemas sao estritos: campo a mais (status, createdByStaffId, valores...) da 422.

const listSchema = z
  .strictObject({
    from: dateField,
    to: dateField,
    status: z
      .string()
      .max(200)
      .transform((value, ctx) => {
        const list = value.split(",").map((item) => item.trim());
        if (list.some((item) => !STATUSES.includes(item))) {
          ctx.addIssue({ code: "custom", message: "Estado desconhecido." });
          return z.NEVER;
        }
        return [...new Set(list)];
      })
      .optional(),
  })
  .superRefine((value, ctx) => {
    if (!isValidDateString(value.from) || !isValidDateString(value.to)) return;
    const days = daysBetween(value.from, value.to) + 1;
    if (days < 1) ctx.addIssue({ code: "custom", path: ["to"], message: "A data final vem antes da inicial." });
    else if (days > MAX_AGENDA_RANGE_DAYS) {
      ctx.addIssue({ code: "custom", path: ["to"], message: `O período pode ter no máximo ${MAX_AGENDA_RANGE_DAYS} dias.` });
    }
  });

// Cursor unico e opaco das pendencias: a posicao de cada um dos tres grupos
// (null = o grupo ja acabou). Base64url de um JSON { r, p, a }.
const position = z.tuple([z.iso.datetime(), idField]);
const cursorSchema = z.strictObject({
  r: position.nullable(),
  p: position.nullable(),
  a: position.nullable(),
});
const cursorField = z
  .string()
  .max(600)
  .transform((value, ctx) => {
    try {
      const parsed = cursorSchema.safeParse(JSON.parse(Buffer.from(value, "base64url").toString("utf8")));
      if (parsed.success) return parsed.data;
    } catch {
      // cai no erro abaixo
    }
    ctx.addIssue({ code: "custom", message: "Cursor inválido." });
    return z.NEVER;
  });
const pendingSchema = z.strictObject({ cursor: cursorField.optional() });

export const encodePendingCursor = (cursor) =>
  Buffer.from(JSON.stringify(cursor), "utf8").toString("base64url");

const idParamSchema = z.strictObject({ id: idField });
// As acoes sobre uma consulta (confirmar, falta, cancelar...) nao recebem corpo: nunca um valor.
const emptyBodySchema = z.strictObject({});

const offsiteSchema = z.strictObject({
  serviceId: idField,
  professionalId: idField,
  date: dateField,
  time: timeField,
  guestName: singleLine(MAX_GUEST_NAME_CHARS).pipe(z.string().min(1, "Informe o nome.")),
  guestPhone: z
    .string()
    .max(40)
    .refine((value) => normalizePhoneBR(value) !== null, {
      message: "Informe um telefone brasileiro válido, com DDD.",
    })
    .transform((value) => normalizePhoneBR(value)),
  outsideHours: z.boolean().optional(),
  // Regioes do rosto (opcional, so pelo nome: nunca preco, nem "decidir na consulta"). Vazio e vazio.
  faceRegions: z
    .array(z.string().refine(isFaceRegionKey, { message: "Região desconhecida." }))
    .max(FACE_REGION_KEYS.length)
    .refine((keys) => new Set(keys).size === keys.length, { message: "Região repetida." })
    .optional(),
});

const blocksQuerySchema = z
  .strictObject({ from: dateField, to: dateField })
  .superRefine((value, ctx) => {
    if (!isValidDateString(value.from) || !isValidDateString(value.to)) return;
    const days = daysBetween(value.from, value.to) + 1;
    if (days < 1) ctx.addIssue({ code: "custom", path: ["to"], message: "A data final vem antes da inicial." });
    else if (days > MAX_BLOCKS_RANGE_DAYS) {
      ctx.addIssue({ code: "custom", path: ["to"], message: `O período pode ter no máximo ${MAX_BLOCKS_RANGE_DAYS} dias.` });
    }
  });

// Sem horas: dias inteiros de fromDate ate o fim de toDate (no maximo 31 dias). Com horas:
// as duas, no mesmo dia, com inicio antes do fim.
const blockSchema = z
  .strictObject({
    professionalId: idField,
    fromDate: dateField,
    toDate: dateField,
    startTime: timeField.optional(),
    endTime: timeField.optional(),
    reason: singleLine(MAX_BLOCK_REASON_CHARS).optional(),
  })
  .superRefine((value, ctx) => {
    const issue = (path, message) => ctx.addIssue({ code: "custom", path: [path], message });
    if (!isValidDateString(value.fromDate) || !isValidDateString(value.toDate)) return;

    const days = daysBetween(value.fromDate, value.toDate) + 1;
    if (days < 1) return issue("toDate", "A data final vem antes da inicial.");

    const hasStart = value.startTime !== undefined;
    const hasEnd = value.endTime !== undefined;
    if (hasStart !== hasEnd) {
      return issue(hasStart ? "endTime" : "startTime", "Informe o início e o fim, ou nenhum dos dois.");
    }
    if (hasStart) {
      if (days !== 1) return issue("toDate", "Um bloqueio com horário vale para um dia só.");
      if (minutesOf(value.startTime) >= minutesOf(value.endTime)) {
        return issue("endTime", "O fim precisa ser depois do início.");
      }
    } else if (days > MAX_BLOCK_DAYS) {
      return issue("toDate", `Um bloqueio pode ter no máximo ${MAX_BLOCK_DAYS} dias.`);
    }
  });

export const parseListQuery = (query) => parseWith(listSchema, query ?? {});
export const parsePendingQuery = (query) => parseWith(pendingSchema, query ?? {});
export const parseEmptyBody = (body) => parseWith(emptyBodySchema, body ?? {});
export const parseIdParam = (params) => parseWith(idParamSchema, params ?? {}).id;
export const parseOffsiteInput = (body) => parseWith(offsiteSchema, body ?? {});
export const parseBlocksQuery = (query) => parseWith(blocksQuerySchema, query ?? {});
export const parseBlockInput = (body) => parseWith(blockSchema, body ?? {});
