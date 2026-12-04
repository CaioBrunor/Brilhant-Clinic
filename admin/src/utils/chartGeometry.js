/*
 * Geometria comum dos gráficos de Vendas em SVG (docs/design-painel-administrativo.md, 14.6). O SVG
 * precisa dos números em px, por isso ficam aqui e não no CSS. As marcas (2 px de linha, 12 px de
 * barra) ficam no CSS de cada gráfico.
 */
import { axisLabel, buildAxis, scaleY } from './chartScale.js'
import { measureText } from './measureText.js'

/** Abaixo desta largura medida o gráfico é "estreito": área mais baixa e eixo sem o "R$ ". */
export const NARROW_WIDTH = 480
export const MARGIN_TOP = 12
export const MARGIN_RIGHT = 12
/** Faixa do eixo X, abaixo da área: rótulo de 13 px e folga de 8 px. */
export const AXIS_BAND = 28
/** Segunda linha do rótulo de mês (o ano). */
export const YEAR_BAND = 16
const GUTTER_PADDING = 8
const LABEL_BASELINE = 21

/** Posição vertical do texto do eixo X, abaixo da área. */
export const axisLabelY = (bottom) => bottom + LABEL_BASELINE

/** Arredonda a 1 casa: coordenadas sem 15 casas decimais no HTML. */
export const round = (value) => Math.round(value * 10) / 10

/**
 * Tudo o que depende da largura medida e dos valores: altura da área (200 px estreito, 240 largo),
 * eixo Y com o zero dentro, rótulos, calha do eixo medida pelo maior rótulo e `y(valor)`.
 */
export function layoutFor(values, width) {
  const narrow = width < NARROW_WIDTH
  const plotHeight = narrow ? 200 : 240
  const axis = buildAxis(values, narrow ? 4 : 5)
  const labels = axis.ticks.map((tick) => ({ tick, text: axisLabel(tick, { prefix: !narrow }) }))
  const left = Math.ceil(Math.max(...labels.map(({ text }) => measureText(text)))) + GUTTER_PADDING

  return {
    narrow,
    plotHeight,
    axis,
    labels,
    left,
    right: width - MARGIN_RIGHT,
    top: MARGIN_TOP,
    bottom: MARGIN_TOP + plotHeight,
    y: scaleY(axis, MARGIN_TOP, plotHeight),
  }
}

const clamp = (value, min, max) => Math.min(Math.max(value, min), max)

/** Raio da ponta de dado das colunas. */
export const COLUMN_RADIUS = 4
const COLUMN_GAP = 2
const MAX_COLUMN_WIDTH = 24
const MIN_COLUMN_WIDTH = 6

/**
 * Colunas agrupadas de três em três (docs/design-painel-administrativo.md, 14.8): a largura de cada
 * coluna (de 6 a 24 px) e o recuo do grupo dentro do espaço dele, para ficar centrado.
 */
export function groupGeometry(groupWidth) {
  const slack = Math.max(6, 0.2 * groupWidth)
  const columnWidth = clamp((groupWidth - slack - COLUMN_GAP * 2) / 3, MIN_COLUMN_WIDTH, MAX_COLUMN_WIDTH)
  const innerWidth = columnWidth * 3 + COLUMN_GAP * 2

  return { columnWidth, step: columnWidth + COLUMN_GAP, offset: (groupWidth - innerWidth) / 2 }
}

/**
 * O contorno de uma coluna: base reta no zero (`baseY`) e ponta de dado arredondada (raio de 4 px) em
 * `valueY`, para cima ou para baixo. Altura mínima de 2 px para o valor não sumir.
 */
export function columnPath(x, width, baseY, valueY) {
  const up = valueY < baseY
  const height = Math.max(2, Math.abs(baseY - valueY))
  const tipY = up ? baseY - height : baseY + height
  const radius = Math.min(COLUMN_RADIUS, width / 2, height)
  const toward = up ? radius : -radius
  const sweep = up ? 1 : 0
  const right = x + width

  return [
    `M${round(x)},${round(baseY)}`,
    `L${round(x)},${round(tipY + toward)}`,
    `A${radius},${radius} 0 0 ${sweep} ${round(x + radius)},${round(tipY)}`,
    `L${round(right - radius)},${round(tipY)}`,
    `A${radius},${radius} 0 0 ${sweep} ${round(right)},${round(tipY + toward)}`,
    `L${round(right)},${round(baseY)}`,
    'Z',
  ].join(' ')
}
