import { useId } from 'react'
import './ChartCard.css'

/**
 * Cartão de um gráfico de Vendas (docs/design-painel-administrativo.md, 14.11): o `h2` com o título,
 * o subtítulo e o corpo. A seção é nomeada pelo título. `container-type` no CSS deixa os gráficos
 * de barras trocarem de arranjo pela largura do cartão, e não pela da janela.
 */
export function ChartCard({ title, subtitle, children }) {
  const titleId = useId()

  return (
    <section className="sales-chart" aria-labelledby={titleId}>
      <header className="sales-chart__header">
        <h2 id={titleId} className="sales-chart__title">
          {title}
        </h2>
        <p className="sales-chart__subtitle">{subtitle}</p>
      </header>
      {children}
    </section>
  )
}
