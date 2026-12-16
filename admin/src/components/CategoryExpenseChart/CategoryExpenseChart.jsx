import { useId } from 'react'
import { salesContent } from '../../content/sales.js'
import { formatMonthTitle } from '../../utils/clinicDate.js'
import { formatMoney } from '../../utils/money.js'
import { buildExpenseRows, expenseSummaryText, toBarRows } from '../../utils/salesSummary.js'
import { ChartCard } from '../ChartCard/ChartCard.jsx'
import { ChartTable } from '../ChartTable/ChartTable.jsx'
import { RankedBars } from '../RankedBars/RankedBars.jsx'

const content = salesContent.byCategory
const TABLE_COLUMNS = [
  { label: content.nameColumn },
  { label: content.marketingColumn },
  { label: content.fixedColumn, numeric: true },
  { label: content.variableColumn, numeric: true },
  { label: content.countColumn, numeric: true },
  { label: content.valueColumn, numeric: true },
]

/**
 * Gráfico 4 de Vendas (docs/design-painel-administrativo.md, 14.11): o gasto de cada categoria em
 * barras ordenadas. Categoria sem nome vira "Sem categoria"; gasto com divulgação leva a etiqueta.
 */
export function CategoryExpenseChart({ dashboard }) {
  const summaryId = useId()
  const monthTitle = formatMonthTitle(dashboard.month)
  const categories = buildExpenseRows(dashboard)
  const subtitle = content.subtitle(monthTitle)

  if (categories.length === 0) {
    return (
      <ChartCard title={content.title} subtitle={subtitle}>
        <p className="sales-chart__empty">{salesContent.emptyChart}</p>
      </ChartCard>
    )
  }

  const bars = toBarRows(categories, null, salesContent.entries)

  return (
    <ChartCard title={content.title} subtitle={subtitle}>
      <RankedBars rows={bars.rows} tone="expense" label={content.listLabel} describedBy={summaryId} />
      <p id={summaryId} className="visually-hidden">
        {expenseSummaryText(dashboard.month, categories)}
      </p>
      <ChartTable
        chartName={content.title}
        caption={content.tableCaption}
        label={content.tableLabel}
        columns={TABLE_COLUMNS}
        rows={categories.map((row) => ({
          key: row.id,
          header: row.name,
          cells: [
            row.marketing ? salesContent.yes : salesContent.no,
            formatMoney(row.fixedCents),
            formatMoney(row.variableCents),
            row.count,
            formatMoney(row.valueCents),
          ],
        }))}
      />
    </ChartCard>
  )
}
