import { Pencil } from 'lucide-react'
import { financeContent } from '../../content/finance.js'
import { monthToInput } from '../../utils/financeSchemas.js'
import { formatMoney } from '../../utils/money.js'
import { Button } from '../Button/Button.jsx'
import './FixedExpensesList.css'

const content = financeContent.fixed

/**
 * Os gastos fixos em vigor, em cartões na grade (docs/design-painel-administrativo.md, 19.3): categoria
 * e descrição, "R$ 2.500,00 por mês · todo dia 5", o período e os botões Editar e Encerrar (com a
 * categoria no nome acessível). `opening` = id do cartão cuja folha está sendo aberta (o botão fica
 * "Abrindo…"). Os botões só funcionam com conexão.
 */
export function FixedExpensesList({ items, online, opening, openingLabel, onPrepare, onEdit, onEnd }) {
  return (
    <ul className="fixed-expenses-list card-grid card-grid--even" role="list" aria-label={content.listLabel}>
      {items.map((item) => (
        <li key={item.id} className="fixed-expenses-list__item">
          <div className="fixed-expenses-list__text">
            <h3 className="fixed-expenses-list__category">{item.category}</h3>
            {item.description && <p className="fixed-expenses-list__description">{item.description}</p>}
          </div>
          <p className="fixed-expenses-list__amount">
            <span className="fixed-expenses-list__money">{formatMoney(item.amountCents)}</span>{' '}
            {content.perMonth(item.dayOfMonth)}
          </p>
          <p className="fixed-expenses-list__period">
            {item.endMonth
              ? content.between(monthToInput(item.startMonth), monthToInput(item.endMonth))
              : content.since(monthToInput(item.startMonth))}
            {item.marketing && <span className="fixed-expenses-list__tag">{content.marketing}</span>}
          </p>
          <div className="fixed-expenses-list__actions">
            <Button
              variant="ghost"
              icon={Pencil}
              disabled={!online}
              busy={opening === item.id}
              busyLabel={openingLabel}
              aria-label={content.editLabel(item.category)}
              onClick={() => onEdit(item)}
              onPointerEnter={onPrepare}
              onFocus={onPrepare}
            >
              {content.edit}
            </Button>
            <Button
              variant="alert"
              disabled={!online}
              aria-label={content.endLabel(item.category)}
              onClick={() => onEnd(item)}
            >
              {content.end}
            </Button>
          </div>
        </li>
      ))}
    </ul>
  )
}
