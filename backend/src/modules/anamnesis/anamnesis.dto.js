// Mapeadores explicitos da anamnese: a lista do que sai esta aqui, nunca o objeto do Prisma
// espalhado. O Record nao traz telefone nem e-mail do paciente, so o nome.
const person = (row) => (row ? { id: row.id, name: row.name } : null);

// Nome do paciente da consulta (conta ou avulso); nulo se a consulta foi anonimizada.
export const patientNameOf = (appointment) => appointment.patient?.name ?? appointment.guestName ?? null;

export const toTemplateSummary = (row, { questionCount }) => ({
  id: row.id,
  title: row.title,
  builtin: row.builtinKey !== null,
  active: row.active,
  // Pronto sem revisao = provisorio (selo so no painel). Modelo personalizado nunca e.
  provisional: row.builtinKey !== null && row.reviewedAt === null,
  version: row.version,
  questionCount,
  updatedAt: row.updatedAt.toISOString(),
});

export const toTemplateDetail = (row, { questions }) => ({
  id: row.id,
  title: row.title,
  builtin: row.builtinKey !== null,
  active: row.active,
  provisional: row.builtinKey !== null && row.reviewedAt === null,
  reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
  version: row.version,
  questions,
});

export const toRecordSummary = (row) => ({
  id: row.id,
  appointmentId: row.appointmentId,
  templateId: row.templateId,
  templateTitle: row.templateTitle,
  version: row.version,
  createdAt: row.createdAt.toISOString(),
  createdBy: person(row.createdByStaff),
  editedAt: row.editedAt ? row.editedAt.toISOString() : null,
  editedBy: person(row.editedByStaff),
});

// `row` traz o resumo e a consulta; `content` e o conteudo ja decifrado e revalidado.
export const toRecordView = (row, content) => ({
  ...toRecordSummary(row),
  appointment: {
    id: row.appointment.id,
    startsAt: row.appointment.startsAt.toISOString(),
    service: { name: row.appointment.service.name },
    professional: { name: row.appointment.professional.name },
    patient: { name: patientNameOf(row.appointment) },
  },
  templateVersion: content.templateVersion,
  questions: content.questions,
  answers: content.answers,
});

export const toPreviousRecord = (row) => ({
  id: row.id,
  appointmentId: row.appointmentId,
  startsAt: row.appointment.startsAt.toISOString(),
  serviceName: row.appointment.service.name,
  patientName: patientNameOf(row.appointment),
  templateTitle: row.templateTitle,
  createdAt: row.createdAt.toISOString(),
});
