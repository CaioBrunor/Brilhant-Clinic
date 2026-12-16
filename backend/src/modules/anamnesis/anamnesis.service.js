import { randomUUID } from "node:crypto";
import { z } from "zod";
import { AppError } from "../../utils/errors.js";
import { validationError } from "../../utils/validate.js";
import { MESSAGES as AGENDA_MESSAGES } from "../agenda/agenda.policy.js";
import * as agenda from "../agenda/agenda.repository.js";
import { isVisible, visibleRange } from "../agenda/agenda.window.js";
import { recordAudit } from "../audit/audit.service.js";
import { hasPermission } from "../staff/staff.permissions.js";
import { validateAnswers } from "./anamnesis.answers.js";
import { patientNameOf, toPreviousRecord, toRecordSummary, toRecordView, toTemplateDetail, toTemplateSummary } from "./anamnesis.dto.js";
import { recordAad } from "./anamnesis.keyring.js";
import { parseStoredQuestions, questionsSchema, serializeQuestions, titleSchema } from "./anamnesis.questions.js";
import { foldForCompare } from "./anamnesis.text.js";
import * as repository from "./anamnesis.repository.js";

const MESSAGES = {
  templateNotFound: "Modelo não encontrado.",
  appointmentNotFound: "Consulta não encontrada.",
  recordNotFound: "Ficha não encontrada.",
  builtin: "Os modelos prontos não se editam. Duplique o modelo para mudar.",
  templateChanged: "O modelo mudou. Abra a ficha de novo.",
  recordChanged: "Esta ficha foi alterada por outra pessoa. Abra de novo.",
  notAllowed: "Não é possível preencher uma ficha para esta consulta.",
  exists: "Já existe uma ficha deste modelo para esta consulta.",
  review: "Só os modelos prontos têm revisão.",
};

// Criar ficha: so consulta confirmada ou realizada (falta = o paciente nao veio). Editar: qualquer.
const CREATABLE_STATUSES = new Set(["CONFIRMED", "COMPLETED"]);
const PREVIOUS_LIMIT = 20;
const PREVIOUS_CANDIDATES = 200;

const collator = new Intl.Collator("pt-BR");
const notFound = (message) => new AppError(404, "NOT_FOUND", message);
const conflict = (code, message) => new AppError(409, code, message);

// Ficha de consulta fora da janela da recepcao (60 dias atras a 180 a frente) da 403; a
// proprietaria ve tudo.
function assertVisible(staff, appointment, now) {
  if (!isVisible(visibleRange(staff, now), appointment.startsAt)) {
    throw new AppError(403, "FORBIDDEN", AGENDA_MESSAGES.forbiddenWindow);
  }
}

// Conteudo cifrado da ficha: titulo, versao do modelo, copia das perguntas e respostas.
const contentSchema = z.strictObject({
  title: titleSchema,
  templateVersion: z.number().int().min(1).max(1_000_000),
  questions: questionsSchema,
  answers: z.array(z.unknown()),
});

// Decifra e REVALIDA (esquema estrito, respostas do tamanho das perguntas e dentro das regras).
// Qualquer falha e erro interno: o registro da tentativa de leitura ja foi gravado e nada sai.
function decodeContent(keyring, row) {
  const plain = keyring.decrypt(
    row.contentEnc,
    recordAad({ id: row.id, appointmentId: row.appointmentId, templateId: row.templateId, version: row.version }),
  );
  const content = contentSchema.parse(JSON.parse(plain));
  let answers;
  try {
    answers = validateAnswers(content.questions, content.answers);
  } catch {
    // Os detalhes do erro de validacao apontam posicoes, mas aqui o dado e do servidor.
    throw new Error("Ficha armazenada invalida.");
  }
  return { ...content, answers };
}

export function createAnamnesisService({ keyring }) {
  const encode = (row, content) =>
    keyring.encrypt(
      JSON.stringify({
        title: content.title,
        templateVersion: content.templateVersion,
        questions: content.questions,
        answers: content.answers,
      }),
      recordAad(row),
    );

  // ---- Modelos ----

  async function listTemplates({ staff }) {
    const canManage = hasPermission(staff, "anamnesis.templates");
    const rows = await repository.listTemplates(repository.defaultDb, { onlyActive: !canManage });
    rows.sort(
      (a, b) =>
        Number(b.builtinKey !== null) - Number(a.builtinKey !== null) || collator.compare(a.title, b.title),
    );
    return {
      templates: rows.map((row) =>
        toTemplateSummary(row, { questionCount: parseStoredQuestions(row.questions).length }),
      ),
    };
  }

  const detailOf = (row) => ({ template: toTemplateDetail(row, { questions: parseStoredQuestions(row.questions) }) });

  async function getTemplate({ staff, id }) {
    const row = await repository.findTemplate(repository.defaultDb, id);
    // Fora de uso: so quem gerencia os modelos enxerga; para os demais e como se nao existisse.
    if (!row || (!row.active && !hasPermission(staff, "anamnesis.templates"))) {
      throw notFound(MESSAGES.templateNotFound);
    }
    return detailOf(row);
  }

  function createTemplate({ staff, input, now }) {
    const questions = serializeQuestions(input.questions);
    return agenda.runTransaction(async (tx) => {
      const row = await repository.createTemplate(tx, {
        title: input.title,
        questions,
        createdByStaffId: staff.id,
      });
      await recordAudit(tx, {
        action: "anamnesis.template_created",
        actorStaffId: staff.id,
        entityId: row.id,
        details: { questions: input.questions.length },
        now,
      });
      return detailOf(row);
    });
  }

  function updateTemplate({ staff, id, input, now }) {
    const questions = serializeQuestions(input.questions);
    return agenda.runTransaction(async (tx) => {
      if (!(await repository.lockTemplate(tx, id))) throw notFound(MESSAGES.templateNotFound);
      const current = await repository.findTemplate(tx, id);
      if (current.builtinKey !== null) throw conflict("ANAMNESIS_TEMPLATE_BUILTIN", MESSAGES.builtin);
      if (current.version !== input.version) {
        throw conflict("ANAMNESIS_TEMPLATE_CHANGED", MESSAGES.templateChanged);
      }

      // Atualizacao condicional pela versao (a trava acima ja serializa; isto e a garantia no banco).
      const changed = await repository.updateTemplateContent(tx, {
        id,
        version: input.version,
        title: input.title,
        questions,
      });
      if (changed === 0) throw conflict("ANAMNESIS_TEMPLATE_CHANGED", MESSAGES.templateChanged);

      await recordAudit(tx, {
        action: "anamnesis.template_updated",
        actorStaffId: staff.id,
        entityId: id,
        details: { version: input.version + 1, questions: input.questions.length },
        now,
      });
      return detailOf(await repository.findTemplate(tx, id));
    });
  }

  // Oculta ou mostra (pronto) / desativa ou ativa (personalizado). Fichas ja feitas nao mudam.
  function setTemplateActive({ staff, id, active, now }) {
    return agenda.runTransaction(async (tx) => {
      if (!(await repository.lockTemplate(tx, id))) throw notFound(MESSAGES.templateNotFound);
      const current = await repository.findTemplate(tx, id);
      if (current.active === active) return detailOf(current);

      const row = await repository.setTemplateActive(tx, id, active);
      await recordAudit(tx, {
        action: "anamnesis.template_visibility_changed",
        actorStaffId: staff.id,
        entityId: id,
        details: { active },
        now,
      });
      return detailOf(row);
    });
  }

  // "Revisei": so nos prontos; grava quem e quando. Repetir nao muda nada (nem audita).
  function reviewTemplate({ staff, id, now }) {
    return agenda.runTransaction(async (tx) => {
      if (!(await repository.lockTemplate(tx, id))) throw notFound(MESSAGES.templateNotFound);
      const current = await repository.findTemplate(tx, id);
      if (current.builtinKey === null) throw validationError("id", MESSAGES.review);
      if (current.reviewedAt !== null) return detailOf(current);

      const row = await repository.markTemplateReviewed(tx, id, { staffId: staff.id, now });
      await recordAudit(tx, {
        action: "anamnesis.template_reviewed",
        actorStaffId: staff.id,
        entityId: id,
        now,
      });
      return detailOf(row);
    });
  }

  // ---- Fichas ----

  // Fichas da consulta (so metadados, sem decifrar) e as anteriores do mesmo paciente (T11): a mesma
  // conta, ou o mesmo telefone E o mesmo nome normalizado. Nome diferente so esconde historico.
  async function listForAppointment({ staff, appointmentId, now }) {
    const db = repository.defaultDb;
    const appointment = await repository.findAppointment(db, appointmentId);
    if (!appointment) throw notFound(MESSAGES.appointmentNotFound);
    assertVisible(staff, appointment, now);

    const phone = appointment.patient?.phone ?? appointment.guestPhone ?? null;
    const name = patientNameOf(appointment);
    const foldedName = name === null ? null : foldForCompare(name);

    const [records, candidates] = await Promise.all([
      repository.listRecordsOfAppointment(db, appointmentId),
      // Consulta anonimizada nao tem com quem juntar: nada de anteriores.
      appointment.anonymizedAt
        ? []
        : repository.listPreviousCandidates(db, {
            appointmentId,
            patientId: appointment.patientId,
            phone,
            range: visibleRange(staff, now),
            take: PREVIOUS_CANDIDATES,
          }),
    ]);

    const samePerson = (candidate) => {
      const other = candidate.appointment;
      if (appointment.patientId !== null && other.patientId === appointment.patientId) return true;
      const otherPhone = other.patient?.phone ?? other.guestPhone ?? null;
      const otherName = patientNameOf(other);
      return (
        phone !== null &&
        foldedName !== null &&
        otherPhone === phone &&
        otherName !== null &&
        foldForCompare(otherName) === foldedName
      );
    };

    return {
      records: records.map(toRecordSummary),
      previous: candidates.filter(samePerson).slice(0, PREVIOUS_LIMIT).map(toPreviousRecord),
    };
  }

  // Ler, auditar, confirmar, decifrar: a linha cifrada e a auditoria saem na MESMA transacao; so
  // depois do commit o conteudo e decifrado. Se a auditoria falhar, nada e decifrado nem sai (500);
  // se a decifracao falhar depois, a tentativa ja esta registrada (500, sem conteudo).
  async function readRecord({ staff, id, now }) {
    const row = await agenda.runTransaction(async (tx) => {
      const found = await repository.findRecord(tx, id);
      if (!found) throw notFound(MESSAGES.recordNotFound);
      assertVisible(staff, found.appointment, now);
      await recordAudit(tx, {
        action: "anamnesis.record_viewed",
        actorStaffId: staff.id,
        entityId: id,
        details: { appointmentId: found.appointmentId },
        now,
      });
      return found;
    });
    return { record: toRecordView(row, decodeContent(keyring, row)) };
  }

  // Cria a ficha de um modelo EM USO, com a copia das perguntas, para uma consulta confirmada ou
  // realizada. A consulta fica travada (FOR UPDATE): duas pessoas criando a mesma ao mesmo tempo
  // viram uma depois da outra, e a segunda recebe 409 ANAMNESIS_EXISTS.
  function createRecord({ staff, input, now }) {
    return agenda.runTransaction(async (tx) => {
      if (!(await repository.lockAppointment(tx, input.appointmentId))) {
        throw notFound(MESSAGES.appointmentNotFound);
      }
      const appointment = await repository.findAppointment(tx, input.appointmentId);
      assertVisible(staff, appointment, now);
      if (appointment.anonymizedAt !== null || !CREATABLE_STATUSES.has(appointment.status)) {
        throw conflict("ANAMNESIS_NOT_ALLOWED", MESSAGES.notAllowed);
      }

      const template = await repository.findTemplate(tx, input.templateId);
      if (!template || !template.active) throw notFound(MESSAGES.templateNotFound);
      if (template.version !== input.templateVersion) {
        throw conflict("ANAMNESIS_TEMPLATE_CHANGED", MESSAGES.templateChanged);
      }
      const existing = await repository.listRecordsOfAppointment(tx, input.appointmentId);
      if (existing.some((record) => record.templateId === template.id)) {
        throw conflict("ANAMNESIS_EXISTS", MESSAGES.exists);
      }

      // Sempre as perguntas do banco: as do cliente nunca entram.
      const questions = parseStoredQuestions(template.questions);
      const answers = validateAnswers(questions, input.answers);

      const id = randomUUID();
      const identity = { id, appointmentId: appointment.id, templateId: template.id, version: 1 };
      const row = await repository.createRecord(tx, {
        id,
        appointmentId: appointment.id,
        templateId: template.id,
        templateTitle: template.title,
        contentEnc: encode(identity, { title: template.title, templateVersion: template.version, questions, answers }),
        createdByStaffId: staff.id,
        createdAt: now,
      });
      await recordAudit(tx, {
        action: "anamnesis.record_created",
        actorStaffId: staff.id,
        entityId: id,
        details: { appointmentId: appointment.id, builtinTemplate: template.builtinKey !== null },
        now,
      });
      return {
        record: toRecordView(
          { ...row, appointment },
          { templateVersion: template.version, questions, answers },
        ),
      };
    });
  }

  // Edita as respostas com as perguntas COPIADAS na ficha (nunca as do modelo de hoje). Um so
  // UPDATE ... WHERE id AND version grava o conteudo recifrado com a versao nova.
  function updateRecord({ staff, id, input, now }) {
    return agenda.runTransaction(async (tx) => {
      const row = await repository.findRecord(tx, id);
      if (!row) throw notFound(MESSAGES.recordNotFound);
      assertVisible(staff, row.appointment, now);
      if (row.appointment.anonymizedAt !== null) throw conflict("ANAMNESIS_NOT_ALLOWED", MESSAGES.notAllowed);
      if (row.version !== input.version) throw conflict("ANAMNESIS_CHANGED", MESSAGES.recordChanged);

      const content = decodeContent(keyring, row);
      const answers = validateAnswers(content.questions, input.answers);
      const nextVersion = row.version + 1;
      const changed = await repository.updateRecordContent(tx, {
        id,
        version: row.version,
        contentEnc: encode(
          { id, appointmentId: row.appointmentId, templateId: row.templateId, version: nextVersion },
          { ...content, answers },
        ),
        staffId: staff.id,
        now,
      });
      if (changed === 0) throw conflict("ANAMNESIS_CHANGED", MESSAGES.recordChanged);

      await recordAudit(tx, {
        action: "anamnesis.record_updated",
        actorStaffId: staff.id,
        entityId: id,
        details: { appointmentId: row.appointmentId, version: nextVersion },
        now,
      });
      return {
        record: toRecordView(
          { ...row, version: nextVersion, editedAt: now, editedByStaff: { id: staff.id, name: staff.name } },
          { ...content, answers },
        ),
      };
    });
  }

  return {
    listTemplates,
    getTemplate,
    createTemplate,
    updateTemplate,
    setTemplateActive,
    reviewTemplate,
    listForAppointment,
    readRecord,
    createRecord,
    updateRecord,
  };
}
