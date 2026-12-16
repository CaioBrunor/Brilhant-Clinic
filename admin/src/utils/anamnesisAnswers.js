/*
 * Respostas de uma ficha de anamnese (docs/painel-administrativo.md, 17.5), só em memória. O formato
 * é o mesmo do estado da tela e do corpo enviado, por POSIÇÃO da pergunta:
 *   SIM_NAO { value } · SIM_NAO_DETALHE { value, detail } · TEXTO_* texto · ESCOLHA_UNICA índice ·
 *   MULTIPLA_ESCOLHA lista de índices · sem resposta, null.
 * A validação do servidor é a que vale; isto dá resposta rápida e monta o corpo.
 */
const YES_NO = ['SIM_NAO', 'SIM_NAO_DETALHE']
const TEXT = ['TEXTO_CURTO', 'TEXTO_LONGO']

export const MAX_SHORT = 200
export const MAX_LONG = 1000

export const emptyAnswers = (questions) => questions.map(() => null)

/** Há resposta de verdade nesta pergunta? (texto só com espaços, lista vazia e `null` não contam) */
export function isAnswered(question, answer) {
  if (answer === null || answer === undefined) {
    return false
  }

  if (YES_NO.includes(question.type)) {
    return typeof answer.value === 'boolean'
  }

  if (TEXT.includes(question.type)) {
    return typeof answer === 'string' && answer.trim() !== ''
  }

  if (question.type === 'ESCOLHA_UNICA') {
    return Number.isInteger(answer)
  }

  return Array.isArray(answer) && answer.length > 0
}

// A condição da pergunta olha só para a pergunta imediatamente anterior.
function conditionMet(showWhen, previous, answer) {
  if (!isAnswered(previous, answer)) {
    return false
  }

  if ('answer' in showWhen) {
    return answer.value === true
  }

  return previous.type === 'MULTIPLA_ESCOLHA' ? answer.includes(showWhen.optionIndex) : answer === showWhen.optionIndex
}

/** A pergunta está à vista? Uma pergunta condicional some quando a anterior também some. */
export function isVisible(questions, answers, index) {
  const { showWhen } = questions[index]

  if (!showWhen || index === 0) {
    return true
  }

  return isVisible(questions, answers, index - 1) && conditionMet(showWhen, questions[index - 1], answers[index - 1])
}

/** Posições das perguntas à vista, obrigatórias e sem resposta. */
export function missingRequired(questions, answers) {
  return questions.reduce(
    (missing, question, index) =>
      question.required && isVisible(questions, answers, index) && !isAnswered(question, answers[index])
        ? [...missing, index]
        : missing,
    [],
  )
}

export function requiredProgress(questions, answers) {
  const required = questions.reduce(
    (list, question, index) => (question.required && isVisible(questions, answers, index) ? [...list, index] : list),
    [],
  )

  return { done: required.filter((index) => isAnswered(questions[index], answers[index])).length, total: required.length }
}

function normalizedText(value, long) {
  const text = typeof value === 'string' ? value.trim() : ''

  return text === '' ? null : long ? text.replace(/\r\n?/g, '\n') : text
}

/**
 * O corpo `answers` do POST e do PUT: pergunta escondida vai `null` (o que o servidor exige), texto
 * aparado (vazio vira `null`), detalhe só com "Sim". O que a pessoa digitou numa pergunta que ficou
 * escondida continua só na memória da tela e nunca é enviado.
 */
export function buildAnswers(questions, answers) {
  return questions.map((question, index) => {
    const answer = answers[index]

    if (!isVisible(questions, answers, index) || !isAnswered(question, answer)) {
      return null
    }

    if (question.type === 'SIM_NAO') {
      return { value: answer.value }
    }

    if (question.type === 'SIM_NAO_DETALHE') {
      return { value: answer.value, detail: answer.value ? normalizedText(answer.detail, false) : null }
    }

    if (TEXT.includes(question.type)) {
      return normalizedText(answer, question.type === 'TEXTO_LONGO')
    }

    if (question.type === 'MULTIPLA_ESCOLHA') {
      return [...answer].sort((a, b) => a - b)
    }

    return answer
  })
}

export function textLimit(question) {
  return question.type === 'TEXTO_LONGO' ? MAX_LONG : MAX_SHORT
}
