import { stockContent } from '../../content/stock.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { fetchMovements } from '../../services/stockApi.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import { dayKeyOf, formatDayMonth, formatTime } from '../../utils/clinicDate.js'
import { Button } from '../Button/Button.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { Skeleton } from '../Skeleton/Skeleton.jsx'
import './StockHistory.css'

const content = stockContent.historyDialog
const SKELETON_ROWS = [0, 1, 2]

// "12/12, 10:00" na hora da clínica.
const whenOf = (iso) => `${formatDayMonth(dayKeyOf(iso))}, ${formatTime(iso)}`

// A frase do movimento. O sinal vai em palavra ("mais", "menos"), nunca só em cor ou símbolo. O consumo diz o
// procedimento e NUNCA o paciente (a API nem o manda).
function describe(movement) {
  const quantity = Math.abs(movement.delta)
  const parts = []

  if (movement.kind === 'INITIAL') {
    parts.push(content.initial(movement.balanceAfter))
  } else if (movement.kind === 'RESTOCK') {
    parts.push(content.restock(quantity))
  } else if (movement.kind === 'CONSUMPTION') {
    parts.push(content.consumption(quantity, movement.shortfall))

    if (movement.serviceName) {
      parts.push(movement.serviceName)
    }
  } else {
    parts.push(content.correction(movement.balanceAfter - movement.delta, movement.balanceAfter))

    if (movement.reason) {
      parts.push(stockContent.correctForm.reasons[movement.reason])
    }
  }

  if (movement.kind !== 'INITIAL' && movement.kind !== 'CORRECTION') {
    parts.push(content.left(movement.balanceAfter))
  }

  return parts.join(' · ')
}

/**
 * Histórico do produto, dentro da folha (docs/design-painel-administrativo.md, 7.9.2): os 30 movimentos mais
 * recentes, mais novos em cima ("05/12, 14:30 · Reposição: mais 50 · Ficaram 99"). Vazio, carregando e erro
 * têm texto próprio. Nunca mostra paciente, consulta nem valor.
 */
export function StockHistory({ item }) {
  const movements = useApiResource((signal) => fetchMovements(item.id, signal), item.id)

  if (movements.status === 'loading') {
    return (
      <div className="stock-history__loading" aria-busy="true">
        <output className="visually-hidden">{content.loading}</output>
        {SKELETON_ROWS.map((row) => (
          <Skeleton key={row} size="long" />
        ))}
      </div>
    )
  }

  if (movements.status === 'error') {
    return (
      <div className="stock-history__error">
        <Notice tone="error">{describeLoadFailure(movements.error, content.loadFailed)}</Notice>
        <Button onClick={movements.reload}>{content.retry}</Button>
      </div>
    )
  }

  if (movements.data.length === 0) {
    return <p className="stock-history__empty">{content.empty}</p>
  }

  return (
    <div className="stock-history">
      <p className="stock-history__note">{content.note}</p>
      <ul className="stock-history__list" role="list" aria-label={content.listLabel}>
        {movements.data.map((movement) => (
          <li key={movement.id} className="stock-history__item">
            <span className="stock-history__when">{whenOf(movement.occurredAt)}</span>
            <span>{describe(movement)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
