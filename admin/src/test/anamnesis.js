/*
 * Apoio dos testes da anamnese: modelos, perguntas e fichas no formato do contrato
 * (docs/painel-administrativo.md, 17.8). Dados fictícios.
 */
export const VIEW = ['agenda.view', 'anamnesis.view']
export const FILL = [...VIEW, 'anamnesis.fill']
export const TEMPLATES = [...FILL, 'anamnesis.templates']

export const question = (overrides = {}) => ({
  label: 'Está em tratamento médico no momento?',
  type: 'SIM_NAO',
  detailLabel: null,
  required: true,
  options: [],
  showWhen: null,
  ...overrides,
})

export const option = (label, exclusive = false) => ({ label, exclusive })

export const template = (overrides = {}) => ({
  id: 't1',
  title: 'Odontologia',
  builtin: true,
  active: true,
  provisional: true,
  reviewedAt: null,
  version: 1,
  questionCount: 3,
  updatedAt: '2026-12-07T15:00:00.000Z',
  questions: [
    question({ type: 'SIM_NAO_DETALHE', detailLabel: 'Qual tratamento?' }),
    question({
      label: 'Você tem ou já teve alguma destas condições?',
      type: 'MULTIPLA_ESCOLHA',
      options: [option('Diabetes'), option('Outra'), option('Nenhuma', true)],
    }),
    question({ label: 'Se marcou "Outra", qual condição?', type: 'TEXTO_CURTO', required: false, showWhen: { optionIndex: 1 } }),
  ],
  ...overrides,
})

export const recordSummary = (overrides = {}) => ({
  id: 'r1',
  appointmentId: 'a1',
  templateId: 't1',
  templateTitle: 'Odontologia',
  version: 1,
  createdAt: '2026-12-07T15:00:00.000Z',
  createdBy: { id: 's1', name: 'Brunna Emanuelly' },
  editedAt: null,
  editedBy: null,
  ...overrides,
})

export const record = (overrides = {}) => {
  const { questions } = template()

  return {
    ...recordSummary(),
    templateVersion: 1,
    appointment: {
      id: 'a1',
      startsAt: '2026-12-07T15:00:00.000Z',
      service: { name: 'Facetas' },
      professional: { name: 'Brunna Emanuelly' },
      patient: { name: 'Maria Silva' },
    },
    questions,
    answers: [{ value: true, detail: 'Dipirona' }, [0, 1], 'Asma'],
    ...overrides,
  }
}

/** O que a API devolve de GET /templates (resumos, sem as perguntas). */
export const summary = (data) => {
  const { questions, ...rest } = data

  return { ...rest, questionCount: questions.length }
}
