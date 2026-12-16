import { PackageX } from 'lucide-react'
import { stockContent } from '../../content/stock.js'
import { formatMoney } from '../../utils/money.js'
import './StockSummary.css'

const content = stockContent.summary

/**
 * Resumo do alto do Estoque (docs/design-painel-administrativo.md, 7.9.2): quantos produtos em uso, quantos em
 * falta e, só com dinheiro (`valueCents` não nulo: quem tem `finance.view`), o valor do estoque. Se algum
 * produto ficou fora da soma (sem valor ou sem quantidade conferida), uma linha diz quantos. A recepção
 * recebe `valueCents` null: nenhuma linha, nenhum espaço de valor.
 */
export function StockSummary({ summary }) {
  return (
    <section className="stock-summary" aria-label={content.label}>
      <dl className="stock-summary__list">
        <div className="stock-summary__item">
          <dt>{content.products}</dt>
          <dd>{summary.products}</dd>
        </div>
        <div className="stock-summary__item">
          <dt>
            <PackageX className="stock-summary__icon" aria-hidden="true" strokeWidth={1.75} />
            {content.out}
          </dt>
          <dd>{summary.out}</dd>
        </div>
        {summary.valueCents !== null && (
          <div className="stock-summary__item">
            <dt>{content.value}</dt>
            <dd>{formatMoney(summary.valueCents)}</dd>
          </div>
        )}
      </dl>
      {summary.left > 0 && <p className="stock-summary__left">{content.left(summary.left)}</p>}
    </section>
  )
}
