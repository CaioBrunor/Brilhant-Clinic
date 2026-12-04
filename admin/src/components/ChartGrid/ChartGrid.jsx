import { round } from '../../utils/chartGeometry.js'
import './ChartGrid.css'

const LABEL_GAP = 8

/**
 * Grade horizontal e rótulos do eixo Y de um gráfico em SVG (docs/design-painel-administrativo.md,
 * 14.6): uma linha contínua de 1 px por valor do eixo, sem grade vertical. Vai dentro de um `<svg>`.
 * `layout` vem de `layoutFor`.
 */
export function ChartGrid({ layout }) {
  const { labels, left, right, y } = layout

  return (
    <g>
      {labels.map(({ tick, text }) => (
        <g key={tick}>
          <line className="chart-grid__line" x1={left} x2={right} y1={round(y(tick))} y2={round(y(tick))} />
          <text className="chart-grid__label" x={left - LABEL_GAP} y={round(y(tick))} dy="0.32em" textAnchor="end">
            {text}
          </text>
        </g>
      ))}
    </g>
  )
}
