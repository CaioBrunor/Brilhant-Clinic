import { formatMoney } from './money.js'

/*
 * As três séries dos gráficos de Vendas, na ordem fixa (docs/design-painel-administrativo.md, 14.5):
 * a cor nunca é o único canal, então cada série tem também a sua forma de marcador.
 */
export const chartSeries = [
  { id: 'revenue', field: 'revenueCents', shape: 'circle' },
  { id: 'expense', field: 'expenseCents', shape: 'square' },
  { id: 'profit', field: 'profitCents', shape: 'diamond' },
]

// O valor de cada série num ponto (um dia ou um mês), em reais por extenso, na ordem de `chartSeries`.
export const moneyList = (point) => chartSeries.map(({ field }) => formatMoney(point[field]))

// O mesmo, por série: { revenue, expense, profit }.
export const moneyById = (point) => Object.fromEntries(chartSeries.map(({ id, field }) => [id, formatMoney(point[field])]))
