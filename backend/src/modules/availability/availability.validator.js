import { z } from "zod";
import { MAX_DAYS_RANGE } from "../../config/scheduling.policy.js";
import { daysBetween, isValidDateString } from "../../utils/clinicTime.js";
import { parseWith } from "../../utils/validate.js";

const dateField = z
  .string()
  .refine(isValidDateString, { message: "Use a data no formato AAAA-MM-DD." });
const idField = z.uuid();

const daysQuery = z
  .object({ from: dateField, to: dateField, serviceId: idField.optional() })
  .superRefine((query, ctx) => {
    if (query.from > query.to) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: "A data final não pode ser anterior à inicial.",
      });
    } else if (daysBetween(query.from, query.to) + 1 > MAX_DAYS_RANGE) {
      ctx.addIssue({
        code: "custom",
        path: ["to"],
        message: `O intervalo pode ter no máximo ${MAX_DAYS_RANGE} dias.`,
      });
    }
  });

const slotsQuery = z.object({ date: dateField, serviceId: idField });

export const parseDaysQuery = (query) => parseWith(daysQuery, query ?? {});
export const parseSlotsQuery = (query) => parseWith(slotsQuery, query ?? {});
