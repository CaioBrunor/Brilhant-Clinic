import { anamnesisContent } from '../content/anamnesis.js'

/*
 * Rascunho de um modelo de anamnese no editor (docs/painel-administrativo.md, 17.5). Cada pergunta e
 * cada opção levam um `uid` só do editor (chave do React e do foco); ele nunca vai para a API. As
 * regras de limite são as do servidor, aqui só para dar resposta rápida.
 */
const messages = anamnesisContent.editor.validation
const CHOICE = ['ESCOLHA_UNICA', 'MULTIPLA_ESCOLHA']
const YES_NO = ['SIM_NAO', 'SIM_NAO_DETALHE']

export const MAX_TITLE = 80
export const MAX_QUESTIONS = 40
export const MAX_QUESTION = 200
export const MAX_DETAIL_LABEL = 60
export const MAX_OPTIONS = 15
export const MAX_OPTION = 80

let counter = 0
export const nextUid = () => `u${(counter += 1)}`

export const usesOptions = (type) => CHOICE.includes(type)

export const newOption = (label = '', exclusive = false) => ({ uid: nextUid(), label, exclusive })

export function newQuestion() {
  return { uid: nextUid(), label: '', type: 'SIM_NAO', detailLabel: '', required: true, options: [], showWhen: null }
}

export function draftFromTemplate(template) {
  return template.questions.map((question) => ({
    uid: nextUid(),
    label: question.label,
    type: question.type,
    detailLabel: question.detailLabel ?? '',
    required: question.required,
    options: question.options.map((option) => newOption(option.label, option.exclusive)),
    showWhen: question.showWhen,
  }))
}

/** O corpo de POST e PUT: sem `uid`, só o que o tipo usa, textos aparados. */
export function payloadFromDraft(title, questions) {
  return {
    title: title.trim(),
    questions: questions.map((question) => ({
      label: question.label.trim(),
      type: question.type,
      detailLabel: question.type === 'SIM_NAO_DETALHE' ? question.detailLabel.trim() : null,
      required: question.required,
      options: usesOptions(question.type)
        ? question.options.map((option) => ({
            label: option.label.trim(),
            exclusive: question.type === 'MULTIPLA_ESCOLHA' && option.exclusive,
          }))
        : [],
      showWhen: question.showWhen,
    })),
  }
}

/** O corpo de POST para duplicar um modelo: "Cópia de ...", mesmas perguntas (do modelo vindo da API). */
export const duplicatePayload = (template) =>
  payloadFromDraft(anamnesisContent.list.copyTitle(template.title), draftFromTemplate(template))

/** Troca o tipo: some o que o tipo novo não usa; um tipo de escolha nasce com duas linhas de opção. */
export function changeType(question, type) {
  const options = usesOptions(type)
    ? question.options.length > 0
      ? question.options.map((option) => ({ ...option, exclusive: type === 'MULTIPLA_ESCOLHA' && option.exclusive }))
      : [newOption(), newOption()]
    : []

  return { ...question, type, options, detailLabel: type === 'SIM_NAO_DETALHE' ? question.detailLabel : '' }
}

/** Trocar o tipo apaga opções já escritas? Então a pessoa precisa confirmar. */
export const losesOptions = (question, type) =>
  !usesOptions(type) && question.options.some((option) => option.label.trim() !== '')

// A condição só vale se o formato cabe na pergunta anterior.
function conditionFits(showWhen, previous) {
  if (showWhen === null) {
    return true
  }

  if (!previous) {
    return false
  }

  if ('answer' in showWhen) {
    return YES_NO.includes(previous.type)
  }

  return usesOptions(previous.type) && showWhen.optionIndex >= 0 && showWhen.optionIndex < previous.options.length
}

/** As condições que deixaram de caber (a pergunta anterior mudou) voltam a "Sempre". Devolve as posições (0 a N-1). */
export function resetBrokenConditions(questions) {
  const reset = []
  const next = questions.map((question, index) => {
    if (conditionFits(question.showWhen, questions[index - 1])) {
      return question
    }

    reset.push(index)
    return { ...question, showWhen: null }
  })

  return { questions: next, reset }
}

function withReset(questions, positions) {
  const reset = []
  const next = questions.map((question, index) => {
    if (positions.includes(index) && question.showWhen !== null) {
      reset.push(index)
      return { ...question, showWhen: null }
    }

    return question
  })

  return { questions: next, reset }
}

/** Troca a pergunta de lugar. Quem passou a ter outra anterior volta a "Sempre". `reset` lista as posições. */
export function moveQuestion(questions, index, delta) {
  const target = index + delta

  if (target < 0 || target >= questions.length) {
    return { questions, reset: [] }
  }

  const moved = [...questions]
  ;[moved[index], moved[target]] = [moved[target], moved[index]]
  const low = Math.min(index, target)

  return withReset(moved, [low, low + 1, low + 2])
}

export function removeQuestion(questions, index) {
  return withReset(
    questions.filter((_, position) => position !== index),
    [index],
  )
}

/** Tira uma opção; as condições da pergunta seguinte que apontavam para as de baixo acompanham. */
export function removeOption(questions, index, optionIndex) {
  const next = questions.map((question, position) => {
    if (position === index) {
      return { ...question, options: question.options.filter((_, at) => at !== optionIndex) }
    }

    if (position === index + 1 && question.showWhen && 'optionIndex' in question.showWhen) {
      const { optionIndex: pointed } = question.showWhen

      if (pointed > optionIndex) {
        return { ...question, showWhen: { optionIndex: pointed - 1 } }
      }
    }

    return question
  })

  return resetBrokenConditions(next)
}

const fold = (text) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim()

/**
 * Confere o rascunho. Devolve `{ title, questions: [{ label, detailLabel, options, optionList }] , count }`:
 * mensagens por campo (`options` por posição da opção, `optionList` para "pelo menos duas") e quantos campos
 * têm erro (o aviso "Corrija N campos").
 */
export function validateDraft(title, questions) {
  const result = { title: null, list: null, questions: [], count: 0 }
  const bump = () => {
    result.count += 1
  }
  const trimmedTitle = title.trim()

  if (trimmedTitle === '') {
    result.title = messages.titleRequired
    bump()
  } else if (trimmedTitle.length > MAX_TITLE) {
    result.title = messages.titleTooLong
    bump()
  }

  if (questions.length === 0) {
    result.list = anamnesisContent.editor.noQuestions
    bump()
  } else if (questions.length > MAX_QUESTIONS) {
    result.list = messages.tooManyQuestions
    bump()
  }

  for (const question of questions) {
    const errors = { label: null, detailLabel: null, optionList: null, options: [] }
    const label = question.label.trim()

    if (label === '') {
      errors.label = messages.questionRequired
      bump()
    } else if (label.length > MAX_QUESTION) {
      errors.label = messages.questionTooLong
      bump()
    }

    if (question.type === 'SIM_NAO_DETALHE') {
      const detail = question.detailLabel.trim()

      if (detail === '') {
        errors.detailLabel = messages.detailRequired
        bump()
      } else if (detail.length > MAX_DETAIL_LABEL) {
        errors.detailLabel = messages.detailTooLong
        bump()
      }
    }

    if (usesOptions(question.type)) {
      const seen = new Set()
      errors.options = question.options.map((option) => {
        const text = option.label.trim()
        let error = null

        if (text === '') {
          error = messages.optionRequired
        } else if (text.length > MAX_OPTION) {
          error = messages.optionTooLong
        } else if (seen.has(fold(text))) {
          error = messages.optionRepeated
        }

        seen.add(fold(text))

        if (error) {
          bump()
        }

        return error
      })

      if (question.options.length < 2) {
        errors.optionList = messages.optionsMin
        bump()
      } else if (question.options.length > MAX_OPTIONS) {
        errors.optionList = messages.tooManyOptions
        bump()
      }
    }

    result.questions.push(errors)
  }

  return result
}

/** O texto da condição para a pergunta `index`, ou `null` se ela não pode ter condição. */
export function conditionChoices(questions, index) {
  const previous = questions[index - 1]

  if (!previous) {
    return null
  }

  if (usesOptions(previous.type)) {
    return previous.options.map((option, optionIndex) => ({
      value: `option:${optionIndex}`,
      label: anamnesisContent.editor.question.onlyIf(option.label.trim() || anamnesisContent.editor.question.untitled),
    }))
  }

  if (YES_NO.includes(previous.type)) {
    return [{ value: 'answer', label: anamnesisContent.editor.question.onlyIfYes }]
  }

  return null
}

export const showWhenToValue = (showWhen) =>
  showWhen === null ? '' : 'answer' in showWhen ? 'answer' : `option:${showWhen.optionIndex}`

export function valueToShowWhen(value) {
  if (value === '') {
    return null
  }

  return value === 'answer' ? { answer: true } : { optionIndex: Number(value.split(':')[1]) }
}
