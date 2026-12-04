import { useId } from 'react'
import { salesContent } from '../../content/sales.js'
import { formatMonthTitle } from '../../utils/clinicDate.js'
import { formatMoney } from '../../utils/money.js'
import { buildAsideRow, buildRevenueRows, revenueSummaryText, toBarRows } from '../../utils/salesSummary.js'
import { ChartCard } from '../ChartCard/ChartCard.jsx'
import { ChartTable } from '../ChartTable/ChartTable.jsx'
import { RankedBars } from '../RankedBars/RankedBars.jsx'

const content = salesContent.byService
const TABLE_COLUMNS = [
  { label: content.nameColumn },
  { label: content.countColumn, numeric: true },
  { label: content.valueColumn, numeric: true },
]

/**
 * Gráfico 3 de Vendas (docs/design-painel-administrativo.md, 14.11): a receita de cada procedimento
 * em barras ordenadas. "Ganhos por fora" (os que não vêm de consultas) é uma linha própria, sempre
 * por último e com a barra vazada.
 */
export function ServiceRevenueChart({ dashboard }) {
  const summaryId = useId()
  const monthTitle = formatMonthTitle(dashboard.month)
  const services = buildRevenueRows(dashboard)
  const aside = buildAsideRow(dashboard)
  const subtitle = content.subtitle(monthTitle)

  if (services.length === 0 && !aside) {
    return (
      <ChartCard title={content.title} subtitle={subtitle}>
        <p className="sales-chart__empty">{salesContent.emptyChart}</p>
      </ChartCard>
    )
  }

  const bars = toBarRows(services, aside, salesContent.consultations)
  const tableRows = [
    ...services.map((row) => ({ key: row.id, header: row.name, cells: [row.count, formatMoney(row.valueCents)] })),
    ...(aside
      ? [{ key: aside.id, header: aside.name, cells: [salesContent.entries(aside.count), formatMoney(aside.valueCents)] }]
      : []),
  ]

  return (
    <ChartCard title={content.title} subtitle={subtitle}>
      <RankedBars rows={bars.rows} aside={bars.aside} tone="revenue" label={content.listLabel} describedBy={summaryId} />
      <p id={summaryId} className="visually-hidden">
        {revenueSummaryText(dashboard.month, services, aside)}
      </p>
      <ChartTable chartName={content.title} caption={content.tableCaption} label={content.tableLabel} columns={TABLE_COLUMNS} rows={tableRows} />
    </ChartCard>
  )
}
