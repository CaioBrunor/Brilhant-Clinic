import { ChevronDown } from 'lucide-react'
import { salesContent } from '../../content/sales.js'
import './ChartTable.css'

/**
 * A tabela equivalente de um gráfico (docs/design-painel-administrativo.md, 14.11): os mesmos números
 * do desenho, num `<details>` fechado. Nenhum dado existe só no gráfico. `columns` leva o rótulo de
 * cada coluna (`numeric` alinha à direita); cada linha tem `header` (a primeira célula, `th scope="row"`)
 * e `cells`. `chartName` entra num texto oculto do botão, porque os quatro se chamam igual. `tall` limita a altura e rola, para as tabelas de 31 linhas.
 */
export function ChartTable({ chartName, caption, label, columns, rows, tall = false }) {
  return (
    <details className="chart-table">
      <summary className="chart-table__summary">
        <span className="chart-table__summary-text">{salesContent.showTable}</span>
        <span className="visually-hidden">{salesContent.showTableOf(chartName)}</span>
        <ChevronDown className="chart-table__chevron" aria-hidden="true" strokeWidth={1.75} />
      </summary>
      {/* Uma tabela que rola de lado precisa ser focável, para o teclado alcançar o que está fora da vista. */}
      {/* oxlint-disable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/prefer-tag-over-role */}
      <div
        className={tall ? 'chart-table__scroll chart-table__scroll--tall' : 'chart-table__scroll'}
        role="region"
        aria-label={label}
        tabIndex={0}
      >
        <table className="chart-table__table">
          <caption className="visually-hidden">{caption}</caption>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.label} scope="col" data-numeric={column.numeric || undefined}>
                  {column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.header}</th>
                {row.cells.map((cell, index) => (
                  <td key={columns[index + 1].label} data-numeric={columns[index + 1].numeric || undefined}>
                    {cell}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {/* oxlint-enable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/prefer-tag-over-role */}
    </details>
  )
}
