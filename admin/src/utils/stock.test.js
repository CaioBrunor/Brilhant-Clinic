import { describe, expect, it } from 'vitest'
import {
  describeStockFailure,
  findByName,
  formatQuantity,
  mergeItems,
  normalizeName,
  searchItems,
  splitItems,
  stockSummary,
  usedInText,
} from './stock.js'

const item = (overrides = {}) => ({
  id: 'i1',
  name: 'Ácido hialurônico',
  unit: 'frasco',
  quantity: 49,
  quantityKnown: true,
  active: true,
  hasMovements: true,
  status: 'IN_STOCK',
  usage: [],
  unitPriceCents: null,
  ...overrides,
})

describe('formatQuantity: o número e a unidade, com o plural certo', () => {
  it.each([
    [1, 'frasco', '1 frasco'],
    [49, 'frasco', '49 frascos'],
    [0, 'frasco', '0 frascos'],
    [1, 'unidade', '1 unidade'],
    [2, 'unidade', '2 unidades'],
    [2, 'par', '2 pares'],
    [1, 'par', '1 par'],
    [3, 'ampola', '3 ampolas'],
    [99999, 'caixa', '99.999 caixas'],
  ])('%s %s vira "%s"', (quantity, unit, expected) => {
    expect(formatQuantity(quantity, unit)).toBe(expected)
  })

  it('unidade que o painel não conhece cai em "unidade"', () => {
    expect(formatQuantity(2, 'metro')).toBe('2 unidades')
  })
})

describe('normalizeName', () => {
  it('tira acento, maiúscula e espaço a mais', () => {
    expect(normalizeName('  Anestésico   LOCAL ')).toBe('anestesico local')
  })
})

describe('splitItems: a ordem da lista', () => {
  it('"Conferir quantidade" primeiro, depois "Em falta", depois os demais, cada grupo por nome', () => {
    const { active } = splitItems([
      item({ id: 'a', name: 'Agulha' }),
      item({ id: 'b', name: 'Zinco', status: 'OUT', quantity: 0 }),
      item({ id: 'c', name: 'Luvas', status: 'CHECK', quantityKnown: false, quantity: 0 }),
      item({ id: 'd', name: 'Batom', status: 'OUT', quantity: 0 }),
      item({ id: 'e', name: 'Bisturi', status: 'CHECK', quantityKnown: false, quantity: 0 }),
      item({ id: 'f', name: 'Álcool' }),
    ])

    expect(active.map(({ name }) => name)).toEqual(['Bisturi', 'Luvas', 'Batom', 'Zinco', 'Agulha', 'Álcool'])
  })

  it('separa os removidos, só por nome, mesmo em falta', () => {
    const { active, removed } = splitItems([
      item({ id: 'a', name: 'Zinco', active: false, status: 'OUT' }),
      item({ id: 'b', name: 'Agulha' }),
      item({ id: 'c', name: 'Batom', active: false }),
    ])

    expect(active.map(({ name }) => name)).toEqual(['Agulha'])
    expect(removed.map(({ name }) => name)).toEqual(['Batom', 'Zinco'])
  })
})

describe('stockSummary: o resumo do alto', () => {
  const items = [
    item({ id: 'a', quantity: 49, unitPriceCents: 12000 }),
    item({ id: 'b', quantity: 0, status: 'OUT', unitPriceCents: 5000 }),
    item({ id: 'c', quantity: 0, status: 'CHECK', quantityKnown: false, unitPriceCents: 9000 }),
    item({ id: 'd', quantity: 10, unitPriceCents: null }),
  ]

  it('conta os produtos e os em falta (só OUT)', () => {
    expect(stockSummary(items, { withMoney: false })).toMatchObject({ products: 4, out: 1 })
  })

  it('sem dinheiro (recepção), não tem valor nem o que ficou de fora da soma', () => {
    const summary = stockSummary(items, { withMoney: false })

    expect(summary.valueCents).toBeNull()
    expect(summary.left).toBeNull()
  })

  it('com dinheiro, soma quantidade vezes valor, sem os "a conferir" nem os sem valor', () => {
    const summary = stockSummary(items, { withMoney: true })

    expect(summary.valueCents).toBe(49 * 12000)
    expect(summary.left).toBe(2)
  })

  it('tudo com valor e conferido: nada fica de fora', () => {
    expect(stockSummary([item({ unitPriceCents: 100 })], { withMoney: true })).toMatchObject({ valueCents: 4900, left: 0 })
  })
})

describe('usedInText', () => {
  const usage = (names) => names.map((name, index) => ({ serviceId: `s${index}`, serviceName: name, perAppointment: index + 1 }))

  it('nenhum procedimento: a frase de que a quantidade só muda ao repor ou corrigir', () => {
    expect(usedInText(item({ usage: [] }))).toBe(
      'Não está ligado a nenhum procedimento. A quantidade só muda quando você repõe ou corrige.',
    )
  })

  it('um: com a quantidade por atendimento na unidade do produto', () => {
    expect(usedInText(item({ usage: usage(['Preenchimento labial']) }))).toBe('Preenchimento labial (1 frasco por atendimento)')
  })

  it('dois: os dois, separados por vírgula', () => {
    expect(usedInText(item({ usage: usage(['Botox', 'Bigode chinês']) }))).toBe(
      'Botox (1 frasco por atendimento), Bigode chinês (2 frascos por atendimento)',
    )
  })

  it('mais de dois: os dois primeiros e "…e mais N"', () => {
    expect(usedInText(item({ usage: usage(['A', 'B', 'C', 'D']) }))).toBe(
      'A (1 frasco por atendimento), B (2 frascos por atendimento) …e mais 2',
    )
  })
})

describe('searchItems', () => {
  const list = [item({ name: 'Anestésico' }), item({ id: 'i2', name: 'Luvas' })]

  it('acha qualquer trecho do nome, sem acento e sem maiúscula', () => {
    expect(searchItems(list, 'anest').map(({ name }) => name)).toEqual(['Anestésico'])
  })

  it('busca vazia devolve a lista inteira', () => {
    expect(searchItems(list, '  ')).toBe(list)
  })
})

describe('findByName', () => {
  it('acha o produto de mesmo nome, sem acento e sem maiúscula, ou null', () => {
    const list = [item({ name: 'Anestésico' })]

    expect(findByName(list, ' anestesico ')?.name).toBe('Anestésico')
    expect(findByName(list, 'Luvas')).toBeNull()
  })
})

describe('mergeItems', () => {
  it('troca os produtos que o servidor devolveu, tira os apagados e junta os criados', () => {
    const loaded = [item({ id: 'a' }), item({ id: 'b' }), item({ id: 'c' })]
    const changed = new Map([
      ['b', item({ id: 'b', quantity: 1 })],
      ['n', item({ id: 'n' })],
    ])

    const merged = mergeItems(loaded, { changed, gone: new Set(['c']) })

    expect(merged.map(({ id }) => id)).toEqual(['a', 'b', 'n'])
    expect(merged[1].quantity).toBe(1)
  })
})

describe('describeStockFailure', () => {
  it('429: diz quanto esperar', () => {
    expect(describeStockFailure({ status: 429, retryAfter: 60 })).toBe('Muitas tentativas. Tente de novo em 1 minuto.')
  })

  it('403 de permissão: "Você não tem acesso a esta ação."', () => {
    expect(describeStockFailure({ status: 403, code: 'FORBIDDEN' })).toBe('Você não tem acesso a esta ação.')
  })

  it('403 de origem recusada: a mensagem própria, nunca a de permissão', () => {
    expect(describeStockFailure({ status: 403, code: 'FORBIDDEN_ORIGIN', message: 'Origem.' })).toBe('Origem.')
  })

  it('503 ocupado: a mensagem do código novo', () => {
    expect(describeStockFailure({ status: 503, code: 'SERVICE_BUSY' })).toMatch(/ocupado/)
  })

  it('erro sem texto próprio: a mensagem inesperada', () => {
    expect(describeStockFailure({ status: 500, code: 'X' })).toBe('Algo deu errado. Tente novamente.')
  })
})
