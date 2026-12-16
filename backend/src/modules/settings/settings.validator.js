import { z } from "zod";
import { parseWith } from "../../utils/validate.js";
import { FACE_REGION_KEYS, isFaceRegionKey } from "../faceRegions/faceRegions.catalog.js";

// Duracao do procedimento: de 15 min a 8 h, em multiplos de 15 (o mesmo passo da agenda por fora).
export const MIN_DURATION_MINUTES = 15;
export const MAX_DURATION_MINUTES = 480;
export const DURATION_STEP_MINUTES = 15;
// Preco em centavos: de R$ 0,01 a R$ 1.000.000,00. NULO = "a confirmar com a clinica" (nenhum valor
// inventado). O preco salvo e PUBLICO: aparece no site para os pacientes.
export const MAX_PRICE_CENTS = 100_000_000;
const MAX_PERIODS = 60;

const idField = z.uuid();

// Todos os esquemas sao estritos: nome e slug do procedimento NAO se editam aqui (estao ligados
// aos textos do site), e campo a mais da 422.
// Regioes do rosto ligadas ao procedimento (17.4): o conjunto INTEIRO (0 a 11; vazio = sem rosto),
// chave do catalogo sem repeticao, preco de 1 centavo a R$ 1.000.000,00 ou nulo (a confirmar).
const faceRegionSchema = z.strictObject({
  key: z.string().refine(isFaceRegionKey, { message: "Região desconhecida." }),
  priceCents: z.number().int().min(1).max(MAX_PRICE_CENTS).nullable(),
});
const faceRegionsField = z
  .array(faceRegionSchema)
  .max(FACE_REGION_KEYS.length)
  .refine((rows) => new Set(rows.map((row) => row.key)).size === rows.length, { message: "Região repetida." });

const patchServiceSchema = z
  .strictObject({
    durationMinutes: z
      .number()
      .int()
      .min(MIN_DURATION_MINUTES)
      .max(MAX_DURATION_MINUTES)
      .refine((value) => value % DURATION_STEP_MINUTES === 0, {
        message: `A duração deve ser múltipla de ${DURATION_STEP_MINUTES} minutos.`,
      })
      .optional(),
    priceCents: z.number().int().min(1).max(MAX_PRICE_CENTS).nullable().optional(),
    active: z.boolean().optional(),
    faceRegions: faceRegionsField.optional(),
  })
  .refine((value) => Object.keys(value).length > 0, { message: "Informe ao menos um campo." });

const timeText = (allowEndOfDay) =>
  z
    .string()
    .refine((value) => (allowEndOfDay && value === "24:00") || /^([01]\d|2[0-3]):[0-5]\d$/.test(value), {
      message: "Hora inválida (use HH:MM).",
    })
    .refine((value) => Number(value.slice(3)) % 15 === 0, { message: "A hora deve ser múltipla de 15 minutos." });

export const minutesOf = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

const periodSchema = z.strictObject({
  weekday: z.number().int().min(0).max(6), // 0 = domingo ... 6 = sabado
  start: timeText(false),
  end: timeText(true),
});

// Troca a semana INTEIRA: sem sobreposicao no mesmo dia (periodos colados, como 09-12 e 12-14, sao
// aceitos) e com inicio antes do fim. Lista vazia = sem expediente.
const putHoursSchema = z
  .strictObject({ professionalId: idField, periods: z.array(periodSchema).max(MAX_PERIODS) })
  .superRefine((value, ctx) => {
    const byDay = new Map();
    value.periods.forEach((period, index) => {
      const start = minutesOf(period.start);
      const end = minutesOf(period.end);
      if (start >= end) {
        ctx.addIssue({ code: "custom", path: ["periods", index, "end"], message: "O fim precisa ser depois do início." });
        return;
      }
      byDay.set(period.weekday, [...(byDay.get(period.weekday) ?? []), { start, end, index }]);
    });
    for (const rows of byDay.values()) {
      rows.sort((a, b) => a.start - b.start);
      for (let i = 1; i < rows.length; i += 1) {
        if (rows[i].start < rows[i - 1].end) {
          ctx.addIssue({
            code: "custom",
            path: ["periods", rows[i].index, "start"],
            message: "Os períodos do mesmo dia não podem se sobrepor.",
          });
        }
      }
    }
  });

const hoursQuerySchema = z.strictObject({ professionalId: idField });
const idParamSchema = z.strictObject({ id: idField });

export const parsePatchService = (body) => parseWith(patchServiceSchema, body ?? {});
export const parsePutHours = (body) => parseWith(putHoursSchema, body ?? {});
export const parseHoursQuery = (query) => parseWith(hoursQuerySchema, query ?? {});
export const parseIdParam = (params) => parseWith(idParamSchema, params ?? {}).id;
