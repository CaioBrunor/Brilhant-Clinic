import { z } from "zod";
import { parseWith } from "../../utils/validate.js";
import { templateBodySchema } from "./anamnesis.questions.js";

// Todos os esquemas sao estritos: campo a mais da 422. O 422 aponta posicoes e regras, nunca o
// texto enviado (parseWith so repete a mensagem generica de cada tipo).
const idField = z.uuid();
const versionField = z.number().int().min(1).max(1_000_000);

const idParamSchema = z.strictObject({ id: idField });
const appointmentParamSchema = z.strictObject({ appointmentId: idField });
const emptyBodySchema = z.strictObject({});

const templatePutSchema = z.strictObject({
  title: templateBodySchema.shape.title,
  questions: templateBodySchema.shape.questions,
  version: versionField,
});
const visibilitySchema = z.strictObject({ active: z.boolean() });

// `answers` e conferido pelo service contra as perguntas COPIADAS (as do banco, nunca as do
// cliente): aqui so se garante que e uma lista de tamanho razoavel.
const answersField = z.array(z.unknown()).max(40);
const createRecordSchema = z.strictObject({
  appointmentId: idField,
  templateId: idField,
  templateVersion: versionField,
  answers: answersField,
});
const updateRecordSchema = z.strictObject({ version: versionField, answers: answersField });

export const parseIdParam = (params) => parseWith(idParamSchema, params ?? {}).id;
export const parseAppointmentParam = (params) => parseWith(appointmentParamSchema, params ?? {}).appointmentId;
export const parseEmptyBody = (body) => parseWith(emptyBodySchema, body ?? {});
export const parseTemplateCreate = (body) => parseWith(templateBodySchema, body ?? {});
export const parseTemplatePut = (body) => parseWith(templatePutSchema, body ?? {});
export const parseVisibility = (body) => parseWith(visibilitySchema, body ?? {});
export const parseRecordCreate = (body) => parseWith(createRecordSchema, body ?? {});
export const parseRecordUpdate = (body) => parseWith(updateRecordSchema, body ?? {});
