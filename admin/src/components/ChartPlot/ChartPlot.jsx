import './ChartPlot.css'

/**
 * A área de plotagem de um gráfico interativo (docs/design-painel-administrativo.md, 14.10): um
 * único ponto de Tab, que responde a setas, Home, End e Esc, e ao mouse e ao toque (`handlers` vem de
 * `useChartCursor`). O desenho dentro dela é `aria-hidden`; o que o leitor de tela lê é o rótulo, o
 * resumo (`describedBy`) e a região `aria-live` do gráfico.
 */
export function ChartPlot({ plotRef, label, describedBy, handlers, children }) {
  return (
    <>
      {/* oxlint-disable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/prefer-tag-over-role -- é um widget de teclado
          (grupo focável com roledescription "gráfico"), como o APG descreve; não existe tag equivalente. */}
      <div
        ref={plotRef}
        className="chart-plot"
        role="group"
        tabIndex={0}
        aria-roledescription="gráfico"
        aria-label={label}
        aria-describedby={describedBy}
        {...handlers}
      >
        {children}
      </div>
      {/* oxlint-enable jsx-a11y/no-noninteractive-tabindex, jsx-a11y/prefer-tag-over-role */}
    </>
  )
}
