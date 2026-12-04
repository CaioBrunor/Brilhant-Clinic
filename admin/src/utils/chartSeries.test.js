import { describe, expect, it } from 'vitest'
import { chartSeries, moneyById, moneyList } from './chartSeries.js'

const plain = (text) => text.replace(/ /g, ' ')
const point = { revenueCents: 920000, expenseCents: 310000, profitCents: -50000 }

describe('chartSeries', () => {
  it('as três séries na ordem fixa, cada uma com a sua forma', () => {
    expect(chartSeries.map(({ id, shape }) => [id, shape])).toEqual([
      ['revenue', 'circle'],
      ['expense', 'square'],
      ['profit', 'diamond'],
    ])
  })

  it('moneyList escreve o valor de cada série em reais, na ordem das séries', () => {
    expect(moneyList(point).map(plain)).toEqual(['R$ 9.200,00', 'R$ 3.100,00', '−R$ 500,00'])
  })

  it('moneyById escreve os mesmos valores, por série', () => {
    expect(Object.fromEntries(Object.entries(moneyById(point)).map(([id, text]) => [id, plain(text)]))).toEqual({
      revenue: 'R$ 9.200,00',
      expense: 'R$ 3.100,00',
      profit: '−R$ 500,00',
    })
  })
})
