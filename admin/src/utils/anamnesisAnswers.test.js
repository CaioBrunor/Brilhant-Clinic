import { describe, expect, it } from 'vitest'
import { buildAnswers, emptyAnswers, isAnswered, isVisible, missingRequired, requiredProgress } from './anamnesisAnswers.js'

const q = (type, extra = {}) => ({ label: 'P', type, detailLabel: null, required: false, options: [], showWhen: null, ...extra })

const questions = [
  q('SIM_NAO_DETALHE', { required: true, detailLabel: 'Qual?' }),
  q('MULTIPLA_ESCOLHA', { required: true, options: [{ label: 'A' }, { label: 'Outra' }, { label: 'Nenhuma', exclusive: true }] }),
  q('TEXTO_CURTO', { showWhen: { optionIndex: 1 }, required: true }),
  q('TEXTO_LONGO'),
]

describe('isAnswered', () => {
  it('texto só com espaços e lista vazia não contam', () => {
    expect(isAnswered(q('TEXTO_CURTO'), '   ')).toBe(false)
    expect(isAnswered(q('MULTIPLA_ESCOLHA'), [])).toBe(false)
    expect(isAnswered(q('ESCOLHA_UNICA'), 0)).toBe(true)
    expect(isAnswered(q('SIM_NAO'), { value: false })).toBe(true)
    expect(isAnswered(q('SIM_NAO'), null)).toBe(false)
  })
})

describe('pergunta condicional', () => {
  it('só aparece com a opção marcada na pergunta anterior', () => {
    expect(isVisible(questions, [null, null, null, null], 2)).toBe(false)
    expect(isVisible(questions, [null, [0], null, null], 2)).toBe(false)
    expect(isVisible(questions, [null, [0, 1], null, null], 2)).toBe(true)
  })

  it('"só se a anterior for Sim" olha o valor da anterior', () => {
    const list = [q('SIM_NAO'), q('TEXTO_CURTO', { showWhen: { answer: true } })]

    expect(isVisible(list, [{ value: false }, null], 1)).toBe(false)
    expect(isVisible(list, [{ value: true }, null], 1)).toBe(true)
  })

  it('uma pergunta escondida nunca é obrigatória', () => {
    expect(missingRequired(questions, [{ value: true }, [0], null, null])).toEqual([])
    expect(missingRequired(questions, [{ value: true }, [1], null, null])).toEqual([2])
    expect(missingRequired(questions, emptyAnswers(questions))).toEqual([0, 1])
  })

  it('conta as obrigatórias à vista que já têm resposta', () => {
    expect(requiredProgress(questions, [{ value: true }, [1], null, null])).toEqual({ done: 2, total: 3 })
  })
})

describe('buildAnswers', () => {
  it('manda null na pergunta escondida, mesmo com texto digitado antes', () => {
    const body = buildAnswers(questions, [{ value: false }, [0], 'texto que sobrou', null])

    expect(body[2]).toBeNull()
  })

  it('detalhe só viaja com "Sim"; texto é aparado e vazio vira null; quebra de linha vira \\n', () => {
    const body = buildAnswers(questions, [{ value: false, detail: 'esquecido' }, [1, 0], '  oi  ', 'a\r\nb  '])

    expect(body[0]).toEqual({ value: false, detail: null })
    expect(body[1]).toEqual([0, 1])
    expect(body[2]).toBe('oi')
    expect(body[3]).toBe('a\nb')
    expect(buildAnswers(questions, [{ value: true, detail: '  ' }, null, null, '   '])).toEqual([
      { value: true, detail: null },
      null,
      null,
      null,
    ])
  })
})
