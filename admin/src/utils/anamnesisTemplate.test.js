import { describe, expect, it } from 'vitest'
import {
  changeType,
  conditionChoices,
  draftFromTemplate,
  moveQuestion,
  newOption,
  newQuestion,
  payloadFromDraft,
  removeOption,
  removeQuestion,
  validateDraft,
} from './anamnesisTemplate.js'

const choice = (labels, extra = {}) => ({
  ...newQuestion(),
  label: 'Condições?',
  type: 'MULTIPLA_ESCOLHA',
  options: labels.map((label) => newOption(label)),
  ...extra,
})
const text = (extra = {}) => ({ ...newQuestion(), label: 'Qual?', type: 'TEXTO_CURTO', ...extra })

describe('payloadFromDraft', () => {
  it('tira os uid, apara os textos e só manda o que o tipo usa', () => {
    const body = payloadFromDraft('  Odonto  ', [
      { ...choice(['A', ' Outra '], { required: false }), detailLabel: 'sobra' },
      text({ showWhen: { optionIndex: 1 } }),
    ])

    expect(body).toEqual({
      title: 'Odonto',
      questions: [
        {
          label: 'Condições?',
          type: 'MULTIPLA_ESCOLHA',
          detailLabel: null,
          required: false,
          options: [
            { label: 'A', exclusive: false },
            { label: 'Outra', exclusive: false },
          ],
          showWhen: null,
        },
        { label: 'Qual?', type: 'TEXTO_CURTO', detailLabel: null, required: true, options: [], showWhen: { optionIndex: 1 } },
      ],
    })
    expect(JSON.stringify(body)).not.toContain('uid')
  })

  it('opção exclusiva só vale em "várias opções"', () => {
    const single = { ...choice(['A', 'B']), type: 'ESCOLHA_UNICA' }
    single.options[0].exclusive = true

    expect(payloadFromDraft('t', [single]).questions[0].options[0].exclusive).toBe(false)
  })
})

describe('changeType', () => {
  it('um tipo de escolha nasce com duas linhas de opção e o tipo sem opções as apaga', () => {
    const toChoice = changeType(text(), 'ESCOLHA_UNICA')
    expect(toChoice.options).toHaveLength(2)
    expect(changeType(toChoice, 'TEXTO_LONGO').options).toEqual([])
  })

  it('tirar o tipo "várias opções" desliga as exclusivas', () => {
    const multiple = choice(['A', 'Nenhuma'])
    multiple.options[1].exclusive = true

    expect(changeType(multiple, 'ESCOLHA_UNICA').options.map((option) => option.exclusive)).toEqual([false, false])
  })
})

describe('condição da pergunta', () => {
  it('trocar duas perguntas de lugar leva a "Sempre" quem passou a ter outra anterior', () => {
    const list = [choice(['A', 'Outra']), text({ showWhen: { optionIndex: 1 } }), text()]
    const { questions, reset } = moveQuestion(list, 1, 1)

    expect(reset).toEqual([2])
    expect(questions.every((question) => question.showWhen === null)).toBe(true)
  })

  it('excluir a pergunta anterior zera a condição de quem ficou no lugar dela', () => {
    const list = [choice(['A', 'Outra']), text({ showWhen: { optionIndex: 1 } })]
    const { questions, reset } = removeQuestion(list, 0)

    expect(questions).toHaveLength(1)
    expect(reset).toEqual([0])
    expect(questions[0].showWhen).toBeNull()
  })

  it('tirar a opção apontada volta a "Sempre"; uma opção acima desloca o índice', () => {
    const list = [choice(['A', 'B', 'Outra']), text({ showWhen: { optionIndex: 2 } })]

    expect(removeOption(list, 0, 0).questions[1].showWhen).toEqual({ optionIndex: 1 })
    expect(removeOption(list, 0, 2).reset).toEqual([1])
  })

  it('a primeira pergunta nunca tem condição; sim ou não oferece "só se a anterior for Sim"', () => {
    const list = [newQuestion(), text()]

    expect(conditionChoices(list, 0)).toBeNull()
    expect(conditionChoices(list, 1)).toEqual([{ value: 'answer', label: 'Só se a anterior for Sim' }])
    expect(conditionChoices([text(), text()], 1)).toBeNull()
  })
})

describe('validateDraft', () => {
  it('conta os campos com erro e aponta opção vazia, repetida e a falta de duas opções', () => {
    const result = validateDraft('', [choice(['Sim', 'sim', '']), choice(['Só uma']), text({ label: ' ' })])

    expect(result.title).toBe('Escreva o título do modelo.')
    expect(result.questions[0].options).toEqual([null, 'Esta opção já existe.', 'Escreva a opção ou remova esta linha.'])
    expect(result.questions[1].optionList).toBe('Escreva pelo menos duas opções.')
    expect(result.questions[2].label).toBe('Escreva a pergunta.')
    expect(result.count).toBe(5)
  })

  it('o detalhe é obrigatório só em "Sim ou Não, com detalhe"', () => {
    const detailed = { ...newQuestion(), label: 'Usa?', type: 'SIM_NAO_DETALHE', detailLabel: ' ' }

    expect(validateDraft('t', [detailed]).questions[0].detailLabel).toBe('Escreva o texto do detalhe.')
    expect(validateDraft('t', [{ ...detailed, type: 'SIM_NAO' }]).count).toBe(0)
  })

  it('sem perguntas, avisa', () => {
    expect(validateDraft('t', []).list).toBe('Adicione pelo menos uma pergunta.')
  })

  it('o modelo vindo da API vira rascunho com uid', () => {
    const draft = draftFromTemplate({
      questions: [{ label: 'x', type: 'SIM_NAO', detailLabel: null, required: true, options: [], showWhen: null }],
    })

    expect(draft[0].uid).toBeTruthy()
    expect(draft[0].detailLabel).toBe('')
  })
})
