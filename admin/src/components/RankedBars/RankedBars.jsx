import { Megaphone } from 'lucide-react'
import { useId, useState } from 'react'
import { salesContent } from '../../content/sales.js'
import { Button } from '../Button/Button.jsx'
import './RankedBars.css'

// Quantas linhas aparecem sem a pessoa pedir as demais (docs/design-painel-administrativo.md, 14.11).
const VISIBLE_ROWS = 8

function BarRow({ row, outlined = false, aside = false }) {
  return (
    <li className={aside ? 'ranked-bars__row ranked-bars__row--aside' : 'ranked-bars__row'}>
      <div className="ranked-bars__label">
        <p className="ranked-bars__name">
          {row.name}
          {row.marketing && (
            <span className="ranked-bars__tag">
              <Megaphone className="ranked-bars__tag-icon" aria-hidden="true" strokeWidth={1.75} />
              {salesContent.marketing}
            </span>
          )}
        </p>
        <p className="ranked-bars__count">{row.detail}</p>
      </div>
      <p className="ranked-bars__value">{row.value}</p>
      <span className="ranked-bars__track" aria-hidden="true">
        {row.share > 0 && (
          <span
            className={outlined ? 'ranked-bars__bar ranked-bars__bar--outlined' : 'ranked-bars__bar'}
            // Variável CSS calculada (parte da maior linha): é o único estilo inline, não há classe para um número.
            style={{ '--share': row.share }}
          />
        )}
      </span>
    </li>
  )
}

/**
 * Barras horizontais ordenadas, em HTML e CSS (docs/design-painel-administrativo.md, 14.11): nome com a
 * contagem, valor ao fim da linha e uma barra de 12 px com a ponta arredondada. A barra é decorativa
 * (`aria-hidden`): a linha é texto completo. Cada linha traz `name`, `detail`, `value` (os textos),
 * `share` (de 0 a 1, contra a maior linha) e, nos gastos, `marketing`. `aside` é a linha que não entra
 * na ordem ("Ganhos por fora"): fica por último, separada por um filete, com a barra vazada, e não conta
 * nas 8 linhas. `tone` ("revenue" ou "expense") escolhe a cor da série.
 */
export function RankedBars({ rows, aside = null, tone, label, describedBy }) {
  const listId = useId()
  const [expanded, setExpanded] = useState(false)
  const shown = expanded ? rows : rows.slice(0, VISIBLE_ROWS)

  return (
    <div className={`ranked-bars ranked-bars--${tone}`}>
      <ul id={listId} className="ranked-bars__list" role="list" aria-label={label} aria-describedby={describedBy}>
        {shown.map((row) => (
          <BarRow key={row.id} row={row} />
        ))}
        {aside && <BarRow row={aside} outlined aside />}
      </ul>
      {rows.length > VISIBLE_ROWS && (
        <Button variant="ghost" aria-expanded={expanded} aria-controls={listId} onClick={() => setExpanded(!expanded)}>
          {expanded ? salesContent.showFewer : salesContent.showAll(rows.length)}
        </Button>
      )}
    </div>
  )
}
