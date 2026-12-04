import { useId, useMemo } from 'react'
import { salesContent } from '../../content/sales.js'
import { useChartCursor } from '../../hooks/useChartCursor.js'
import { useElementWidth } from '../../hooks/useElementWidth.js'
import { AXIS_BAND, axisLabelY, layoutFor, round } from '../../utils/chartGeometry.js'
import { chartSeries, moneyById, moneyList } from '../../utils/chartSeries.js'
import { accumulateDaily, dayAxisLabels, daysInMonth } from '../../utils/chartScale.js'
import { formatDayMonth, formatMonthName } from '../../utils/clinicDate.js'
import { cumulativeSummaryText, hasDailyData } from '../../utils/salesSummary.js'
import { ChartCard } from '../ChartCard/ChartCard.jsx'
import { ChartGrid } from '../ChartGrid/ChartGrid.jsx'
import { ChartPlot } from '../ChartPlot/ChartPlot.jsx'
import { ChartReadout } from '../ChartReadout/ChartReadout.jsx'
import { ChartTable } from '../ChartTable/ChartTable.jsx'
import { SeriesMarker } from '../SeriesMarker/SeriesMarker.jsx'
import './CumulativeChart.css'

const content = salesContent.cumulative
// Gastos primeiro e Lucro por último: o marfim fica por cima, é a série da história.
const DRAW_ORDER = ['expense', 'revenue', 'profit']
const PAGE_STEP = 7
const TABLE_COLUMNS = [
  { label: content.dayColumn },
  { label: salesContent.series.revenue, numeric: true },
  { label: salesContent.series.expense, numeric: true },
  { label: salesContent.series.profit, numeric: true },
]

const seriesById = Object.fromEntries(chartSeries.map((series) => [series.id, series]))

/**
 * Gráfico 1 de Vendas (docs/design-painel-administrativo.md, 14.7): receita, gastos e lucro acumulados
 * dia a dia, em linhas, do dia 1 até `throughDate`. O eixo X é o mês inteiro. O lucro tem uma área
 * sombreada entre a linha e o zero. Sem previsão nem tracejado depois de hoje. Com lançamentos de data
 * futura (`laterEntries`), o vazio diz "até hoje": os totais têm valor que o dia a dia não mostra.
 */
export function CumulativeChart({ dashboard, laterEntries = false }) {
  const { month, daily } = dashboard
  const summaryId = useId()
  // O id vai dentro de `url(#...)`: só letras e algarismos.
  const washId = useId().replace(/\W/g, '')
  const [plotRef, width] = useElementWidth()
  const points = useMemo(() => accumulateDaily(daily), [daily])
  const hasData = hasDailyData(dashboard)
  const values = useMemo(
    () => points.flatMap((point) => [point.revenueCents, point.expenseCents, point.profitCents]),
    [points],
  )
  // A calha do eixo Y depende da largura real dos rótulos.
  const layout = useMemo(() => layoutFor(values, width), [values, width])
  const { left, right, top, bottom, plotHeight, narrow, y } = layout
  const plotWidth = right - left
  const totalDays = daysInMonth(month)
  const dayOf = (point) => Number(point.date.slice(8))
  const xOfDay = (day) => left + ((day - 1) / Math.max(totalDays - 1, 1)) * plotWidth
  const last = points.length - 1
  const cursor = useChartCursor({
    count: points.length,
    pageStep: PAGE_STEP,
    indexFromX: (x) => Math.round(((x - left) / plotWidth) * (totalDays - 1)),
  })
  const subtitle = content.subtitle(Number(dashboard.throughDate.slice(8)), formatMonthName(month))

  if (!hasData) {
    return (
      <ChartCard title={content.title} subtitle={subtitle}>
        <p className="sales-chart__empty">
          {laterEntries ? salesContent.emptyChartUntilToday : salesContent.emptyChart}
        </p>
      </ChartCard>
    )
  }

  const shown = points[cursor.shown]
  const announced = cursor.announced === null ? null : points[cursor.announced]
  const markerIndexes = cursor.shown === last ? [last] : [last, cursor.shown]
  const polyline = (series) =>
    points.map((point) => `${round(xOfDay(dayOf(point)))},${round(y(point[series.field]))}`).join(' ')
  // O degradê da área do lucro, ancorado no zero (0.11): a cor na linha mais afastada, transparente no zero e,
  // se o lucro mudou de sinal, a cor de novo do outro lado.
  const profits = points.map((point) => point.profitCents)
  const washTop = round(y(Math.max(...profits, 0)))
  const washBottom = round(y(Math.min(...profits, 0)))
  const washZero = washBottom === washTop ? 0 : (round(y(0)) - washTop) / (washBottom - washTop)
  const washPath = `M${points
    .map((point) => `${round(xOfDay(dayOf(point)))},${round(y(point.profitCents))}`)
    .join(' L')} L${round(xOfDay(dayOf(points[last])))},${round(y(0))} L${round(xOfDay(dayOf(points[0])))},${round(y(0))} Z`

  return (
    <ChartCard title={content.title} subtitle={subtitle}>
      <ChartReadout
        heading={content.readoutHeading(formatDayMonth(shown.date))}
        kind="line"
        names={salesContent.series}
        values={moneyById(shown)}
      />

      <ChartPlot plotRef={plotRef} label={content.areaLabel} describedBy={summaryId} handlers={cursor.handlers}>
        <svg width={width} height={bottom + AXIS_BAND} aria-hidden="true" focusable="false">
          <ChartGrid layout={layout} />
          {points.length > 1 && (
            <>
              <defs>
                <linearGradient id={washId} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1={washTop} y2={washBottom}>
                  <stop offset="0" className={Math.max(...profits) > 0 ? 'cumulative-chart__stop' : 'cumulative-chart__stop cumulative-chart__stop--zero'} />
                  <stop offset={washZero} className="cumulative-chart__stop cumulative-chart__stop--zero" />
                  <stop offset="1" className={Math.min(...profits) < 0 ? 'cumulative-chart__stop' : 'cumulative-chart__stop cumulative-chart__stop--zero'} />
                </linearGradient>
              </defs>
              <path className="cumulative-chart__wash" d={washPath} fill={`url(#${washId})`} />
            </>
          )}
          <line className="chart-baseline" x1={left} x2={right} y1={round(y(0))} y2={round(y(0))} />
          {points.length > 1 &&
            DRAW_ORDER.map((id) => (
              <polyline key={id} className={`chart-line chart-line--${id}`} points={polyline(seriesById[id])} />
            ))}
          {cursor.active !== null && (
            <line
              className="chart-baseline"
              x1={round(xOfDay(dayOf(shown)))}
              x2={round(xOfDay(dayOf(shown)))}
              y1={top}
              y2={bottom}
            />
          )}
          {markerIndexes.flatMap((index) =>
            DRAW_ORDER.map((id) => (
              <SeriesMarker
                key={`${index}-${id}`}
                series={id}
                shape={seriesById[id].shape}
                x={round(xOfDay(dayOf(points[index])))}
                y={round(y(points[index][seriesById[id].field]))}
              />
            )),
          )}
          {dayAxisLabels(totalDays, narrow).map((day) => (
            <text
              key={day}
              className="chart-axis__label"
              x={round(xOfDay(day))}
              y={axisLabelY(top + plotHeight)}
              textAnchor={day === totalDays ? 'end' : 'middle'}
            >
              {day}
            </text>
          ))}
        </svg>
      </ChartPlot>

      <p id={summaryId} className="visually-hidden">
        {cumulativeSummaryText(points)}
      </p>
      <output className="visually-hidden">
        {announced &&
          content.announce(`${dayOf(announced)} de ${formatMonthName(month)}`, ...moneyList(announced))}
      </output>

      <ChartTable
        chartName={content.title}
        caption={content.tableCaption}
        label={content.tableLabel}
        columns={TABLE_COLUMNS}
        tall
        rows={points.map((point) => ({
          key: point.date,
          header: formatDayMonth(point.date),
          cells: moneyList(point),
        }))}
      />
    </ChartCard>
  )
}
