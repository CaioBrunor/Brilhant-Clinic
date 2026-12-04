import { useId, useMemo } from 'react'
import { salesContent } from '../../content/sales.js'
import { useChartCursor } from '../../hooks/useChartCursor.js'
import { useElementWidth } from '../../hooks/useElementWidth.js'
import {
  AXIS_BAND,
  axisLabelY,
  columnPath,
  groupGeometry,
  layoutFor,
  round,
  YEAR_BAND,
} from '../../utils/chartGeometry.js'
import { chartSeries, moneyById, moneyList } from '../../utils/chartSeries.js'
import { formatDayMonth, formatMonthName, formatMonthTitle } from '../../utils/clinicDate.js'
import { hasMonthsData, monthRangeText, monthsSummaryText } from '../../utils/salesSummary.js'
import { ChartCard } from '../ChartCard/ChartCard.jsx'
import { ChartGrid } from '../ChartGrid/ChartGrid.jsx'
import { ChartPlot } from '../ChartPlot/ChartPlot.jsx'
import { ChartReadout } from '../ChartReadout/ChartReadout.jsx'
import { ChartTable } from '../ChartTable/ChartTable.jsx'
import './MonthsChart.css'

const content = salesContent.months
const TABLE_COLUMNS = [
  { label: content.monthColumn },
  { label: salesContent.series.revenue, numeric: true },
  { label: salesContent.series.expense, numeric: true },
  { label: salesContent.series.profit, numeric: true },
]

// "jun", "jul", "nov": as três primeiras letras do nome do mês.
const shortMonth = (monthKey) => formatMonthName(monthKey).slice(0, 3)

/**
 * Gráfico 2 de Vendas (docs/design-painel-administrativo.md, 14.8): colunas agrupadas, três por mês
 * (Receita, Gastos, Lucro), dos seis meses que terminam no mês escolhido. Cada mês é um total
 * separado, então o que se compara é a altura contra o zero comum. O último mês, se for o atual,
 * diz "até 29/11" na leitura e na tabela, mas a coluna é igual às outras. Com lançamentos de data futura
 * (`laterEntries`) o mês já inclui o que vem depois de hoje, então o "até" não se aplica.
 */
export function MonthsChart({ dashboard, partial, laterEntries = false }) {
  const { months, throughDate } = dashboard
  const summaryId = useId()
  // O `useId` do React tem símbolos; o `url(#...)` da textura quer só letras e números.
  const textureBase = `chart-texture-${useId().replace(/\W/g, '')}`
  const [plotRef, width] = useElementWidth()
  const values = useMemo(
    () => months.flatMap((month) => chartSeries.map(({ field }) => month[field])),
    [months],
  )
  // A calha do eixo Y depende da largura real dos rótulos.
  const layout = useMemo(() => layoutFor(values, width), [values, width])
  const { left, right, top, bottom, plotHeight, y } = layout
  const groupWidth = (right - left) / months.length
  const { columnWidth, step, offset } = groupGeometry(groupWidth)
  const last = months.length - 1
  const cursor = useChartCursor({
    count: months.length,
    indexFromX: (x) => Math.floor((x - left) / groupWidth),
  })
  const through = formatDayMonth(throughDate)
  const dated = partial && !laterEntries
  const subtitle = content.subtitle(monthRangeText(months), dated ? through : null)
  const textureIds = { expense: `${textureBase}-45`, profit: `${textureBase}-135` }

  if (!hasMonthsData(dashboard)) {
    return (
      <ChartCard title={content.title} subtitle={subtitle}>
        <p className="sales-chart__empty">{salesContent.emptyChart}</p>
      </ChartCard>
    )
  }

  const isPartial = (index) => dated && index === last
  const titleOf = (index) =>
    isPartial(index)
      ? content.partialTitle(formatMonthTitle(months[index].month), through)
      : formatMonthTitle(months[index].month)
  const bands = cursor.shown === last ? [last] : [last, cursor.shown]
  const announcedText =
    cursor.announced === null
      ? null
      : content.announce(
          isPartial(cursor.announced)
            ? `${formatMonthTitle(months[cursor.announced].month)}, até ${through}`
            : formatMonthTitle(months[cursor.announced].month),
          ...moneyList(months[cursor.announced]),
        )

  return (
    <ChartCard title={content.title} subtitle={subtitle}>
      <ChartReadout
        heading={titleOf(cursor.shown)}
        kind="column"
        names={salesContent.series}
        values={moneyById(months[cursor.shown])}
        textureIds={textureIds}
      />

      <ChartPlot plotRef={plotRef} label={content.areaLabel} describedBy={summaryId} handlers={cursor.handlers}>
        <svg width={width} height={bottom + AXIS_BAND + YEAR_BAND} aria-hidden="true" focusable="false">
          <defs>
            {[
              ['45', textureIds.expense],
              ['135', textureIds.profit],
            ].map(([angle, id]) => (
              <pattern key={id} id={id} width="6" height="6" patternUnits="userSpaceOnUse" patternTransform={`rotate(${angle})`}>
                <line x1="0" y1="0" x2="0" y2="6" stroke="CanvasText" strokeWidth="2" />
              </pattern>
            ))}
          </defs>
          <ChartGrid layout={layout} />
          {bands.map((index) => (
            <rect
              key={index}
              className="months-chart__band"
              x={round(left + index * groupWidth)}
              y={top}
              width={round(groupWidth)}
              height={plotHeight}
            />
          ))}
          <line className="chart-baseline" x1={left} x2={right} y1={round(y(0))} y2={round(y(0))} />
          {months.map((month, index) =>
            chartSeries.map(({ id, field }, seriesIndex) => {
              if (month[field] === 0) {
                return null
              }

              const path = columnPath(
                left + index * groupWidth + offset + seriesIndex * step,
                columnWidth,
                y(0),
                y(month[field]),
              )

              return (
                <g key={`${month.month}-${id}`}>
                  <path className={`chart-column chart-column--${id}`} d={path} />
                  {textureIds[id] && <path className="chart-column__texture" d={path} fill={`url(#${textureIds[id]})`} />}
                </g>
              )
            }),
          )}
          {months.map((month, index) => {
            const center = round(left + (index + 0.5) * groupWidth)
            const current = bands.includes(index)
            const showYear = index === 0 || month.month.endsWith('-01')

            return (
              <g key={month.month}>
                <text
                  className={current ? 'chart-axis__label chart-axis__label--current' : 'chart-axis__label'}
                  x={center}
                  y={axisLabelY(bottom)}
                  textAnchor="middle"
                >
                  {shortMonth(month.month)}
                </text>
                {showYear && (
                  <text className="chart-axis__label" x={center} y={axisLabelY(bottom) + YEAR_BAND} textAnchor="middle">
                    {month.month.slice(0, 4)}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </ChartPlot>

      <p id={summaryId} className="visually-hidden">
        {monthsSummaryText(dashboard, dated)}
      </p>
      <output className="visually-hidden">
        {announcedText}
      </output>

      <ChartTable
        chartName={content.title}
        caption={content.tableCaption}
        label={content.tableLabel}
        columns={TABLE_COLUMNS}
        rows={months.map((month, index) => ({
          key: month.month,
          header: titleOf(index),
          cells: moneyList(month),
        }))}
      />
    </ChartCard>
  )
}
