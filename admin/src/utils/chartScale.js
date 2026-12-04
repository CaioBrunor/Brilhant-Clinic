/*
 * Escala e rótulos dos gráficos de Vendas (docs/design-painel-administrativo.md, 14.6 e 14.7).
 * Funções puras: o SVG só desenha o que sai daqui. Os valores entram e saem em centavos.
 */
const MINUS = '−'
// Passos em reais: 1, 2, 5, 10, 20, 25, 50, 100, 200, 250, ... (de R$ 1 a muito além do que a clínica fatura).
// Os de 10, 20 e 50 são os de 1, 2 e 5 uma potência acima, então só estas quatro bases geram a lista toda.
const STEP_BASES = [1, 2, 5, 25]
const STEPS = Array.from({ length: 9 }, (_, power) => STEP_BASES.map((base) => base * 10 ** power))
  .flat()
  .sort((a, b) => a - b)

const labelNumber = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 })

/**
 * Eixo Y com o zero sempre dentro. `values` são centavos; `intervals` é a quantidade-alvo de
 * intervalos (4 com 200 px de área, 5 com 240 px). Devolve o passo, os limites e as marcas, em centavos.
 */
export function buildAxis(values, intervals) {
  const lowest = Math.min(0, ...values) / 100
  const highest = Math.max(0, ...values) / 100
  const rough = (highest - lowest) / intervals
  const step = STEPS.find((candidate) => candidate >= rough) ?? STEPS.at(-1)
  const first = Math.floor(lowest / step)
  // Sem nenhum valor (tudo zero) o eixo ainda precisa de altura: ao menos um passo acima do zero.
  const last = Math.max(Math.ceil(highest / step), first + 1)
  const ticks = Array.from({ length: last - first + 1 }, (_, index) => Math.round((first + index) * step * 100))

  return { step: step * 100, min: ticks[0], max: ticks.at(-1), ticks }
}

/** `y(valor)`: onde o valor cai na área de plotagem (o máximo no topo, o mínimo na base). */
export function scaleY(axis, top, height) {
  const range = axis.max - axis.min

  return (value) => top + ((axis.max - value) / range) * height
}

/**
 * Rótulo curto do eixo: "R$ 0", "R$ 500", "R$ 2,5 mil", "R$ 1,5 mi", "−R$ 1 mil". Sem `prefix`, o "R$ "
 * sai (gráficos estreitos). Mil e milhão levam até duas casas, porque os passos de 25 geram "1,25 mil".
 */
export function axisLabel(cents, { prefix }) {
  const reais = Math.abs(cents) / 100
  const sign = cents < 0 ? MINUS : ''
  const currency = prefix ? 'R$ ' : ''

  if (reais === 0) {
    return `${currency}0`
  }

  if (reais < 1000) {
    return `${sign}${currency}${labelNumber.format(reais)}`
  }

  if (reais < 1_000_000) {
    return `${sign}${currency}${labelNumber.format(reais / 1000)} mil`
  }

  return `${sign}${currency}${labelNumber.format(reais / 1_000_000)} mi`
}

/** Acumulado do mês: receita e gastos somados até cada dia, e o lucro (receita menos gastos). */
export function accumulateDaily(daily) {
  let revenueCents = 0
  let expenseCents = 0

  return daily.map((day) => {
    revenueCents += day.revenueCents
    expenseCents += day.expenseCents

    return { date: day.date, revenueCents, expenseCents, profitCents: revenueCents - expenseCents }
  })
}

/** Quantos dias tem o mês "AAAA-MM". */
export function daysInMonth(monthKey) {
  const [year, month] = monthKey.split('-').map(Number)

  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

/**
 * Os dias que levam rótulo no eixo X do acumulado. Largo: 1, 5, 10, 15, 20, 25 e o último dia (que
 * some se ficar a menos de 3 dias do 25). Estreito: 1, 10, 20 e o último dia.
 */
export function dayAxisLabels(totalDays, narrow) {
  if (narrow) {
    return [1, 10, 20, totalDays]
  }

  const labels = [1, 5, 10, 15, 20, 25]

  return totalDays - 25 < 3 ? labels : [...labels, totalDays]
}
