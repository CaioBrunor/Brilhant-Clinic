import { describe, expect, it } from 'vitest'
import { procedureDetails } from './procedureDetails.js'
import { procedureCategories, procedures } from './procedures.js'

// Limites que cabem nos 4 quadros lado a lado (docs/design-system.md, "Passo a passo").
const STEP_COUNT = 4
const TITLE_MAX_CHARS = 14
const TITLE_WORDS = { min: 1, max: 2 }
const TEXT_MAX_CHARS = 40
const TEXT_WORDS = { min: 4, max: 7 }
const WORD_MAX_LETTERS = 12

const entries = Object.entries(procedureDetails)

function wordsOf(text) {
  return text.trim().split(/\s+/)
}

function lettersIn(word) {
  return word.replace(/[^\p{L}]/gu, '').length
}

/** Lista as etapas que passam de um limite, para a falha dizer qual texto encurtar. */
function stepsOutOfLimits(steps, field, { maxChars, words }) {
  return steps
    .filter((step) => {
      const count = wordsOf(step[field]).length

      return step[field].length > maxChars || count < words.min || count > words.max
    })
    .map((step) => `${field}: "${step[field]}" (${step[field].length} caracteres)`)
}

describe('conteúdo das páginas de procedimento', () => {
  it('cada procedimento da lista tem a sua página, e nenhuma página sobra', () => {
    const slugs = procedureCategories.flatMap((category) => category.items.map((item) => item.slug))

    expect(Object.keys(procedureDetails).sort()).toEqual([...slugs].sort())
    expect(new Set(slugs).size).toBe(slugs.length)
  })

  it.each(entries)('"%s" traz o resumo, uma string não vazia, e o passo a passo', (_slug, details) => {
    expect(Object.keys(details).sort()).toEqual(['steps', 'summary'])
    expect(typeof details.summary).toBe('string')
    expect(details.summary.trim().length).toBeGreaterThan(0)
    expect(Array.isArray(details.steps)).toBe(true)
  })

  it.each(entries)('"%s" tem exatamente 4 etapas, a primeira é "Avaliação"', (_slug, details) => {
    expect(details.steps).toHaveLength(STEP_COUNT)
    expect(details.steps[0].title).toBe('Avaliação')
  })

  it.each(entries)('"%s": cada etapa tem só título e texto, não vazios', (_slug, details) => {
    for (const step of details.steps) {
      expect(Object.keys(step).sort()).toEqual(['text', 'title'])
      expect(typeof step.title).toBe('string')
      expect(typeof step.text).toBe('string')
      expect(step.title.trim().length).toBeGreaterThan(0)
      expect(step.text.trim().length).toBeGreaterThan(0)
    }
  })

  it.each(entries)(
    '"%s": os títulos têm 1 ou 2 palavras e até 14 caracteres',
    (_slug, details) => {
      expect(
        stepsOutOfLimits(details.steps, 'title', { maxChars: TITLE_MAX_CHARS, words: TITLE_WORDS }),
      ).toEqual([])
    },
  )

  it.each(entries)(
    '"%s": os textos têm de 4 a 7 palavras e até 40 caracteres',
    (_slug, details) => {
      expect(
        stepsOutOfLimits(details.steps, 'text', { maxChars: TEXT_MAX_CHARS, words: TEXT_WORDS }),
      ).toEqual([])
    },
  )

  it.each(entries)('"%s": nenhuma palavra das etapas passa de 12 letras', (_slug, details) => {
    const longWords = details.steps
      .flatMap((step) => [...wordsOf(step.title), ...wordsOf(step.text)])
      .filter((word) => lettersIn(word) > WORD_MAX_LETTERS)

    expect(longWords).toEqual([])
  })

  it('a lista em sequência guarda a categoria de cada procedimento', () => {
    expect(procedures).toHaveLength(8)
    expect(procedures[0]).toMatchObject({ slug: 'design-de-sorriso', categoryId: 'odontologia' })
    expect(procedures[7]).toMatchObject({ slug: 'bigode-chines', categoryId: 'harmonizacao' })
  })
})
