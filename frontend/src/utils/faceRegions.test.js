import { describe, expect, it } from 'vitest'
import {
  describeAnnouncement,
  describeChosenRegions,
  reconcileRegionChoice,
  summarizeRegions,
} from './faceRegions.js'

// O Intl separa "R$" do número com um espaço sem quebra; os testes não dependem desse caractere.
const normalize = (text) => text.replace(/\s/g, ' ')
const announce = (args) => normalize(describeAnnouncement(args))

const REGIONS = [
  { key: 'testa', label: 'Testa', priceCents: 60000 },
  { key: 'glabela', label: 'Entre as sobrancelhas', priceCents: 45000 },
  { key: 'boca', label: 'Boca e lábios', priceCents: null },
]

describe('summarizeRegions', () => {
  it('devolve as escolhidas na ordem do catálogo, não na ordem do toque', () => {
    const summary = summarizeRegions(REGIONS, ['glabela', 'testa'])

    expect(summary.chosen.map((region) => region.key)).toEqual(['testa', 'glabela'])
    expect(summary.count).toBe(2)
  })

  it('soma só as regiões que têm preço e conta as sem preço à parte', () => {
    const summary = summarizeRegions(REGIONS, ['testa', 'boca', 'glabela'])

    expect(summary.totalCents).toBe(105000)
    expect(summary.unpricedCount).toBe(1)
  })

  it('o total é nulo quando nenhuma escolhida tem preço', () => {
    const summary = summarizeRegions(REGIONS, ['boca'])

    expect(summary.totalCents).toBeNull()
    expect(summary.unpricedCount).toBe(1)
  })

  it('ignora chaves que não pertencem ao procedimento', () => {
    const summary = summarizeRegions(REGIONS, ['nariz', 'testa'])

    expect(summary.chosen.map((region) => region.key)).toEqual(['testa'])
  })

  it('sem escolha: zero regiões e total nulo', () => {
    expect(summarizeRegions(REGIONS, [])).toEqual({
      chosen: [],
      count: 0,
      totalCents: null,
      unpricedCount: 0,
    })
  })
})

describe('describeChosenRegions (segunda linha do resumo da ação)', () => {
  const chosen = (...keys) => summarizeRegions(REGIONS, keys).chosen

  it('até duas regiões, pelo nome', () => {
    expect(describeChosenRegions('Botox', chosen('testa'), false)).toBe('Botox · Testa')
    expect(describeChosenRegions('Botox', chosen('testa', 'boca'), false)).toBe(
      'Botox · Testa e Boca e lábios',
    )
  })

  it('com três ou mais, só a quantidade', () => {
    expect(describeChosenRegions('Botox', chosen('testa', 'glabela', 'boca'), false)).toBe(
      'Botox · 3 regiões',
    )
  })

  it('na consulta, diz que as regiões ficam para a consulta', () => {
    expect(describeChosenRegions('Botox', [], true)).toBe('Botox · regiões na consulta')
  })
})

describe('describeAnnouncement (região viva)', () => {
  const state = (keys, deferred = false) => ({
    ...summarizeRegions(REGIONS, keys),
    deferred,
  })

  it('região escolhida diz o total quando há preço', () => {
    expect(announce({ type: 'chosen', label: 'Testa', after: state(['testa']) })).toBe(
      'Testa escolhida. 1 região, total R$ 600,00.',
    )
    expect(
      announce({ type: 'chosen', label: 'Entre as sobrancelhas', after: state(['testa', 'glabela']) }),
    ).toBe('Entre as sobrancelhas escolhida. 2 regiões, total R$ 1.050,00.')
  })

  it('sem preço nenhum, diz que o valor é a confirmar', () => {
    expect(announce({ type: 'chosen', label: 'Boca e lábios', after: state(['boca']) })).toBe(
      'Boca e lábios escolhida. 1 região, a confirmar com a clínica.',
    )
  })

  it('região removida diz o que sobrou', () => {
    expect(announce({ type: 'removed', label: 'Boca e lábios', after: state(['testa']) })).toBe(
      'Boca e lábios removida. 1 região, total R$ 600,00.',
    )
    expect(announce({ type: 'removed', label: 'Testa', after: state([]) })).toBe(
      'Testa removida. Nenhuma região escolhida.',
    )
  })

  it('escolher uma região com a decisão na consulta marcada avisa que ela foi desmarcada', () => {
    expect(
      announce({
        type: 'chosen',
        label: 'Testa',
        after: state(['testa']),
        clearedDeferred: true,
      }),
    ).toBe('Testa escolhida. Decisão na consulta desmarcada. 1 região, total R$ 600,00.')
  })

  it('decidir na consulta avisa que as regiões foram desmarcadas, só se havia alguma', () => {
    expect(announce({ type: 'deferred', clearedRegions: true })).toBe(
      'Decisão na consulta escolhida. Regiões desmarcadas.',
    )
    expect(announce({ type: 'deferred', clearedRegions: false })).toBe(
      'Decisão na consulta escolhida.',
    )
    expect(announce({ type: 'deferred-removed' })).toBe('Decisão na consulta removida.')
  })
})

describe('reconcileRegionChoice (depois de recarregar os procedimentos)', () => {
  it('mantém as regiões que ainda valem e descarta as que saíram', () => {
    const fresh = [REGIONS[0], REGIONS[2]]

    expect(reconcileRegionChoice({ keys: ['testa', 'glabela'], deferred: false }, fresh)).toEqual({
      keys: ['testa'],
      deferred: false,
    })
  })

  it('mantém "decidir na consulta" enquanto o procedimento ainda tem regiões', () => {
    expect(reconcileRegionChoice({ keys: [], deferred: true }, REGIONS)).toEqual({
      keys: [],
      deferred: true,
    })
  })

  it('sem regiões no procedimento, não sobra escolha nenhuma', () => {
    expect(reconcileRegionChoice({ keys: ['testa'], deferred: false }, [])).toEqual({
      keys: [],
      deferred: false,
    })
    expect(reconcileRegionChoice({ keys: [], deferred: true }, [])).toEqual({
      keys: [],
      deferred: false,
    })
  })
})
