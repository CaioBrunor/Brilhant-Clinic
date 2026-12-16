import { errorMessages } from '../content/errors.js'
import { ApiError, apiRequest } from './apiClient.js'

/*
 * Anamneses (docs/painel-administrativo.md, 17.5 e 17.8), prefixo /api/admin/anamnesis. A ficha é
 * dado de saúde: as respostas passam por aqui só em memória, nunca em localStorage, sessionStorage
 * ou qualquer outro armazenamento do navegador. Cada resposta sai de um mapeador explícito (um campo
 * a mais, como telefone, nunca chega às telas).
 */
const BASE = '/api/admin/anamnesis'

export const QUESTION_TYPES = ['SIM_NAO', 'SIM_NAO_DETALHE', 'TEXTO_CURTO', 'TEXTO_LONGO', 'ESCOLHA_UNICA', 'MULTIPLA_ESCOLHA']

function unexpectedResponse() {
  return new ApiError({ status: 200, code: 'UNEXPECTED_ERROR', message: errorMessages.unexpected })
}

const isText = (value) => typeof value === 'string' && value.length > 0
const isObject = (value) => value !== null && typeof value === 'object'

function readShowWhen(data) {
  if (data === null || data === undefined) {
    return null
  }

  if (isObject(data) && Number.isInteger(data.optionIndex)) {
    return { optionIndex: data.optionIndex }
  }

  if (isObject(data) && data.answer === true) {
    return { answer: true }
  }

  throw unexpectedResponse()
}

export function readQuestion(data) {
  if (!isObject(data) || !isText(data.label) || !QUESTION_TYPES.includes(data.type) || !Array.isArray(data.options)) {
    throw unexpectedResponse()
  }

  return {
    label: data.label,
    type: data.type,
    detailLabel: typeof data.detailLabel === 'string' ? data.detailLabel : null,
    required: data.required === true,
    options: data.options.map((option) => {
      if (!isObject(option) || !isText(option.label)) {
        throw unexpectedResponse()
      }

      return { label: option.label, exclusive: option.exclusive === true }
    }),
    showWhen: readShowWhen(data.showWhen),
  }
}

function readQuestions(list) {
  if (!Array.isArray(list)) {
    throw unexpectedResponse()
  }

  return list.map(readQuestion)
}

function readTemplateSummary(data) {
  if (!isObject(data) || !isText(data.id) || !isText(data.title) || !Number.isInteger(data.version)) {
    throw unexpectedResponse()
  }

  return {
    id: data.id,
    title: data.title,
    builtin: data.builtin === true,
    active: data.active !== false,
    provisional: data.provisional === true,
    reviewedAt: typeof data.reviewedAt === 'string' ? data.reviewedAt : null,
    version: data.version,
    questionCount: Number.isInteger(data.questionCount) ? data.questionCount : null,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
  }
}

function readTemplate(data) {
  return { ...readTemplateSummary(data), questions: readQuestions(data.questions) }
}

function readPerson(data) {
  return isObject(data) && isText(data.name) ? { id: data.id, name: data.name } : null
}

function readRecordSummary(data) {
  if (!isObject(data) || !isText(data.id) || !isText(data.appointmentId) || !isText(data.templateTitle)) {
    throw unexpectedResponse()
  }

  return {
    id: data.id,
    appointmentId: data.appointmentId,
    templateId: data.templateId,
    templateTitle: data.templateTitle,
    version: data.version,
    createdAt: data.createdAt,
    createdBy: readPerson(data.createdBy),
    editedAt: typeof data.editedAt === 'string' ? data.editedAt : null,
    editedBy: readPerson(data.editedBy),
  }
}

function readPrevious(data) {
  if (!isObject(data) || !isText(data.id) || !isText(data.templateTitle)) {
    throw unexpectedResponse()
  }

  return {
    id: data.id,
    appointmentId: data.appointmentId,
    startsAt: data.startsAt,
    serviceName: typeof data.serviceName === 'string' ? data.serviceName : '',
    patientName: typeof data.patientName === 'string' ? data.patientName : '',
    templateTitle: data.templateTitle,
    createdAt: data.createdAt,
  }
}

function readRecord(data) {
  const questions = readQuestions(data?.questions)

  if (!Array.isArray(data.answers) || data.answers.length !== questions.length || !isObject(data.appointment)) {
    throw unexpectedResponse()
  }

  const { appointment } = data

  return {
    ...readRecordSummary(data),
    templateVersion: data.templateVersion,
    appointment: {
      id: appointment.id,
      startsAt: appointment.startsAt,
      serviceName: appointment.service?.name ?? '',
      professionalName: appointment.professional?.name ?? '',
      patientName: appointment.patient?.name ?? '',
    },
    questions,
    answers: data.answers,
  }
}

/** Os modelos: os em uso (com `anamnesis.view`) ou todos (com `anamnesis.templates`). */
export async function fetchTemplates(signal) {
  const data = await apiRequest(`${BASE}/templates`, { signal })

  if (!Array.isArray(data?.templates)) {
    throw unexpectedResponse()
  }

  return data.templates.map(readTemplateSummary)
}

export async function fetchTemplate(id, signal) {
  const data = await apiRequest(`${BASE}/templates/${encodeURIComponent(id)}`, { signal })

  return readTemplate(data?.template)
}

export async function createTemplate(body) {
  const data = await apiRequest(`${BASE}/templates`, { method: 'POST', body })

  return readTemplate(data?.template)
}

export async function updateTemplate(id, body) {
  const data = await apiRequest(`${BASE}/templates/${encodeURIComponent(id)}`, { method: 'PUT', body })

  return readTemplate(data?.template)
}

export async function setTemplateActive(id, active) {
  const data = await apiRequest(`${BASE}/templates/${encodeURIComponent(id)}`, { method: 'PATCH', body: { active } })

  return readTemplate(data?.template)
}

export async function reviewTemplate(id) {
  const data = await apiRequest(`${BASE}/templates/${encodeURIComponent(id)}/review`, { method: 'POST' })

  return readTemplate(data?.template)
}

/** As fichas da consulta e as anteriores do mesmo paciente (só metadados, sem as respostas). */
export async function fetchAppointmentRecords(appointmentId, signal) {
  const data = await apiRequest(`${BASE}/appointments/${encodeURIComponent(appointmentId)}/records`, { signal })

  if (!Array.isArray(data?.records) || !Array.isArray(data?.previous)) {
    throw unexpectedResponse()
  }

  return { records: data.records.map(readRecordSummary), previous: data.previous.map(readPrevious) }
}

/** Uma ficha com as respostas. Cada leitura é auditada no servidor. */
export async function fetchRecord(id, signal) {
  const data = await apiRequest(`${BASE}/records/${encodeURIComponent(id)}`, { signal })

  return readRecord(data?.record)
}

export async function createRecord(body) {
  const data = await apiRequest(`${BASE}/records`, { method: 'POST', body })

  return readRecord(data?.record)
}

export async function updateRecord(id, body) {
  const data = await apiRequest(`${BASE}/records/${encodeURIComponent(id)}`, { method: 'PUT', body })

  return readRecord(data?.record)
}

/**
 * Renova a sessão enquanto a ficha é preenchida (20 perguntas podem passar do prazo de inatividade sem
 * nenhuma chamada). É o `GET /auth/me`, que renova; o 401 aqui encerra a sessão como em qualquer chamada.
 */
export function renewSession() {
  return apiRequest('/api/admin/auth/me')
}
