import { TriangleAlert } from 'lucide-react'
import { useId, useState } from 'react'
import { indicatorsContent } from '../../content/indicators.js'
import { Button } from '../Button/Button.jsx'
import './IndicatorCard.css'

// Quantas linhas da lista (por profissional, por item) aparecem sem a pessoa pedir as demais.
const VISIBLE_ROWS = 3

/**
 * Cartão de indicador (docs/design-painel-administrativo.md, 6.11): título, número grande, frase,
 * aviso opcional (ou um complemento neutro), filete e o valor do mês anterior, sempre nessa ordem. Sem gráfico, sem seta e sem
 * cor de "bom" ou "ruim". Número sem base aparece como "—" e o leitor de tela lê "Sem dado". Uma
 * lista de mais de 3 linhas mostra 3 e um botão "Mostrar todos (N)".
 */
export function IndicatorCard({ card }) {
  const titleId = useId()
  const listId = useId()
  const [expanded, setExpanded] = useState(false)
  const rows = card.list ?? []
  const shown = expanded ? rows : rows.slice(0, VISIBLE_ROWS)

  return (
    <article className="indicator-card" aria-labelledby={titleId}>
      <h3 id={titleId} className="indicator-card__title">
        {card.title}
      </h3>

      <p className="indicator-card__value">
        {card.value === null ? (
          <>
            <span aria-hidden="true">—</span>
            <span className="visually-hidden">{indicatorsContent.noData}</span>
          </>
        ) : (
          card.value
        )}
      </p>

      <p className="indicator-card__phrase">{card.phrase}</p>

      {card.note && (
        <p className="indicator-card__note">
          <TriangleAlert className="indicator-card__note-icon" aria-hidden="true" strokeWidth={1.75} />
          <span>{card.note}</span>
        </p>
      )}

      {card.detail && <p className="indicator-card__detail">{card.detail}</p>}

      {rows.length > 0 && (
        <div className="indicator-card__list-block">
          <dl id={listId} className="indicator-card__list">
            {shown.map((row) => (
              <div key={row.label} className="indicator-card__row">
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
          {rows.length > VISIBLE_ROWS && (
            <Button variant="ghost" aria-expanded={expanded} aria-controls={listId} onClick={() => setExpanded(!expanded)}>
              {expanded ? indicatorsContent.showFewer : indicatorsContent.showAll(rows.length)}
            </Button>
          )}
        </div>
      )}

      <p className="indicator-card__previous">{card.previous}</p>
    </article>
  )
}
