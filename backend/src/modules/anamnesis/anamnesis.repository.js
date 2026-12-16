import { prisma } from "../../database/prisma.js";

// Acesso ao banco da anamnese. As funcoes cujo primeiro parametro e `db` rodam dentro de uma
// transacao (agenda.repository.runTransaction); o service so repassa o cliente. content_enc (o
// conteudo cifrado) so e lido por quem vai decifrar: as listas usam so metadados.
export const defaultDb = prisma;

// ---- Modelos ----

const templateSelect = {
  id: true,
  builtinKey: true,
  title: true,
  questions: true,
  version: true,
  active: true,
  reviewedAt: true,
  updatedAt: true,
};

export const listTemplates = (db, { onlyActive }) =>
  db.anamnesisTemplate.findMany({
    where: onlyActive ? { active: true } : {},
    select: templateSelect,
  });

export const findTemplate = (db, id) => db.anamnesisTemplate.findUnique({ where: { id }, select: templateSelect });

export const createTemplate = (db, data) => db.anamnesisTemplate.create({ data, select: templateSelect });

// Trava a linha do modelo (revisar e ocultar nao correm juntos com a edicao).
export async function lockTemplate(db, id) {
  const rows = await db.$queryRaw`SELECT id FROM anamnesis_templates WHERE id = ${id} FOR UPDATE`;
  return rows.length > 0;
}

// Edicao atomica pela versao: `UPDATE ... WHERE id AND version`. 0 linhas = outra pessoa editou antes.
export async function updateTemplateContent(db, { id, version, title, questions }) {
  const result = await db.anamnesisTemplate.updateMany({
    where: { id, version },
    data: { title, questions, version: version + 1 },
  });
  return result.count;
}

export const setTemplateActive = (db, id, active) =>
  db.anamnesisTemplate.update({ where: { id }, data: { active }, select: templateSelect });

export const markTemplateReviewed = (db, id, { staffId, now }) =>
  db.anamnesisTemplate.update({
    where: { id },
    data: { reviewedAt: now, reviewedByStaffId: staffId },
    select: templateSelect,
  });

// ---- Consulta (para as fichas) ----

const appointmentSelect = {
  id: true,
  startsAt: true,
  status: true,
  anonymizedAt: true,
  patientId: true,
  guestName: true,
  guestPhone: true,
  patient: { select: { name: true, phone: true } },
  service: { select: { name: true } },
  professional: { select: { name: true } },
};

export const findAppointment = (db, id) => db.appointment.findUnique({ where: { id }, select: appointmentSelect });

// Trava a linha da consulta (criar ficha nao corre junto com uma mudanca de estado ou a anonimizacao).
export async function lockAppointment(db, id) {
  const rows = await db.$queryRaw`SELECT id FROM appointments WHERE id = ${id} FOR UPDATE`;
  return rows.length > 0;
}

// ---- Fichas ----

const personSelect = { select: { id: true, name: true } };

const summarySelect = {
  id: true,
  appointmentId: true,
  templateId: true,
  templateTitle: true,
  version: true,
  createdAt: true,
  editedAt: true,
  createdByStaff: personSelect,
  editedByStaff: personSelect,
};

// Ficha com a consulta e o conteudo cifrado (para ler e editar).
const recordSelect = {
  ...summarySelect,
  contentEnc: true,
  appointment: { select: appointmentSelect },
};

export const findRecord = (db, id) => db.anamnesisRecord.findUnique({ where: { id }, select: recordSelect });

export const listRecordsOfAppointment = (db, appointmentId) =>
  db.anamnesisRecord.findMany({
    where: { appointmentId },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: summarySelect,
  });

export const createRecord = (db, data) => db.anamnesisRecord.create({ data, select: summarySelect });

// Edicao atomica: grava o conteudo novo, `version + 1`, quem e quando, SO se a versao ainda e a que
// o cliente viu. Devolve quantas linhas mudaram (0 = outra edicao veio antes).
export async function updateRecordContent(db, { id, version, contentEnc, staffId, now }) {
  const result = await db.anamnesisRecord.updateMany({
    where: { id, version },
    data: { contentEnc, version: version + 1, editedByStaffId: staffId, editedAt: now },
  });
  return result.count;
}

// Fichas de OUTRAS consultas candidatas a "anteriores" do mesmo paciente: mesma conta, ou o mesmo
// telefone (conta ou avulso); o filtro por nome e feito pelo service. Consultas anonimizadas nunca
// entram. `range` (so a recepcao) limita a janela de datas. Mais recentes primeiro.
export function listPreviousCandidates(db, { appointmentId, patientId, phone, range, take }) {
  const sameWho = [
    ...(patientId ? [{ patientId }] : []),
    ...(phone ? [{ patient: { phone } }, { guestPhone: phone }] : []),
  ];
  if (sameWho.length === 0) return Promise.resolve([]);
  return db.anamnesisRecord.findMany({
    where: {
      appointmentId: { not: appointmentId },
      appointment: {
        anonymizedAt: null,
        OR: sameWho,
        ...(range ? { startsAt: { gte: range.from, lt: range.to } } : {}),
      },
    },
    orderBy: [{ appointment: { startsAt: "desc" } }, { id: "desc" }],
    take,
    select: {
      id: true,
      appointmentId: true,
      templateTitle: true,
      createdAt: true,
      appointment: {
        select: {
          startsAt: true,
          patientId: true,
          guestName: true,
          guestPhone: true,
          patient: { select: { name: true, phone: true } },
          service: { select: { name: true } },
        },
      },
    },
  });
}

// ---- Verificacao das chaves e scripts ----

// Uma ficha de amostra por kid presente no banco ({ id, appointmentId, templateId, version,
// contentEnc }): o prefixo do conteudo cifrado e o kid.
export async function sampleRecordPerKid(db = prisma) {
  const kids = await db.$queryRaw`
    SELECT SUBSTRING_INDEX(content_enc, '.', 1) AS kid, MIN(id) AS id
    FROM anamnesis_records GROUP BY SUBSTRING_INDEX(content_enc, '.', 1)`;
  if (kids.length === 0) return [];
  return db.anamnesisRecord.findMany({
    where: { id: { in: kids.map((row) => row.id) } },
    select: { id: true, appointmentId: true, templateId: true, version: true, contentEnc: true },
  });
}

// Para o rekey: as fichas com o conteudo cifrado, em lotes por id (cursor).
export const listRecordsForRekey = (db, { afterId, take }) =>
  db.anamnesisRecord.findMany({
    where: afterId ? { id: { gt: afterId } } : {},
    orderBy: { id: "asc" },
    take,
    select: { id: true, appointmentId: true, templateId: true, version: true, contentEnc: true },
  });

// Troca o conteudo cifrado SO se ainda for o antigo (compare-and-swap); nao muda versao nem edited_at.
export async function swapContentEnc(db, { id, oldContentEnc, newContentEnc }) {
  const result = await db.anamnesisRecord.updateMany({
    where: { id, contentEnc: oldContentEnc },
    data: { contentEnc: newContentEnc },
  });
  return result.count;
}
