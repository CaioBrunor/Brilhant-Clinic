import './SeriesMarker.css'

const HALF_SQUARE = 4.5
const HALF_DIAMOND = 6
const RADIUS = 5

/**
 * Marcador de uma série dentro de um SVG (docs/design-painel-administrativo.md, 14.5 e 14.6): círculo
 * (Receita), quadrado (Gastos) ou losango (Lucro), todos com mais de 8 px e com um anel de 2 px.
 * A forma é o que distingue as séries quando as cores da marca ficam parecidas.
 */
export function SeriesMarker({ series, shape, x, y }) {
  const className = `series-marker series-marker--${series}`

  if (shape === 'square') {
    return (
      <rect
        className={className}
        x={x - HALF_SQUARE}
        y={y - HALF_SQUARE}
        width={HALF_SQUARE * 2}
        height={HALF_SQUARE * 2}
      />
    )
  }

  if (shape === 'diamond') {
    return (
      <polygon
        className={className}
        points={`${x},${y - HALF_DIAMOND} ${x + HALF_DIAMOND},${y} ${x},${y + HALF_DIAMOND} ${x - HALF_DIAMOND},${y}`}
      />
    )
  }

  return <circle className={className} cx={x} cy={y} r={RADIUS} />
}
