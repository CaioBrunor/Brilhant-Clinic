import { chartSeries } from '../../utils/chartSeries.js'
import { SeriesMarker } from '../SeriesMarker/SeriesMarker.jsx'
import './ChartReadout.css'

const KEY_WIDTH = 28
const KEY_HEIGHT = 12

function SeriesKey({ series, shape, kind, textureId }) {
  if (kind === 'column') {
    return (
      <svg className="chart-readout__key" width={KEY_HEIGHT} height={KEY_HEIGHT} aria-hidden="true" focusable="false">
        <rect className={`chart-column chart-column--${series}`} width={KEY_HEIGHT} height={KEY_HEIGHT} rx="2" />
        {textureId && (
          <rect
            className="chart-column__texture"
            width={KEY_HEIGHT}
            height={KEY_HEIGHT}
            rx="2"
            fill={`url(#${textureId})`}
          />
        )}
      </svg>
    )
  }

  return (
    <svg className="chart-readout__key" width={KEY_WIDTH} height={KEY_HEIGHT} aria-hidden="true" focusable="false">
      <line className={`chart-line chart-line--${series}`} x1="0" x2={KEY_WIDTH} y1={KEY_HEIGHT / 2} y2={KEY_HEIGHT / 2} />
      <SeriesMarker series={series} shape={shape} x={KEY_WIDTH / 2} y={KEY_HEIGHT / 2} />
    </svg>
  )
}

/**
 * Legenda com leitura (docs/design-painel-administrativo.md, 14.9): o bloco fixo acima do gráfico que
 * diz o que é cada série (a chave tem a mesma forma da marca no gráfico) e o valor do dia ou mês
 * ativo. Faz o papel do tooltip, preso no lugar: igual por mouse, toque e teclado, e não cobre o
 * gráfico. `kind`: "line" (chave de linha com marcador) ou "column" (quadrado). `names` e `values`
 * trazem um texto por série (receita, gastos, lucro). `textureIds` só vale nas colunas, para o modo
 * de cores forçadas.
 */
export function ChartReadout({ heading, kind, names, values, textureIds = {} }) {
  return (
    <div className="chart-readout">
      <p className="chart-readout__heading">{heading}</p>
      <dl className="chart-readout__list">
        {chartSeries.map(({ id, shape }) => (
          <div key={id} className="chart-readout__row">
            <dt className="chart-readout__name">
              <SeriesKey series={id} shape={shape} kind={kind} textureId={textureIds[id]} />
              {names[id]}
            </dt>
            <dd className="chart-readout__value">{values[id]}</dd>
          </div>
        ))}
      </dl>
    </div>
  )
}
