import { ArchiveRestore, ClipboardCheck, History, PackageX, Pencil, Trash2 } from 'lucide-react'
import { stockContent } from '../../content/stock.js'
import { formatMoney } from '../../utils/money.js'
import { formatQuantity, usedInText } from '../../utils/stock.js'
import { Button } from '../Button/Button.jsx'
import './StockRow.css'

const content = stockContent

// "49 frascos": o número em destaque e a unidade ao lado, lidos juntos num texto só.
function Quantity({ item }) {
  if (item.status === 'CHECK') {
    return <p className="stock-row__check-text">{content.quantityToCheck}</p>
  }

  const [number, ...unit] = formatQuantity(item.quantity, item.unit).split(' ')

  return (
    <p className="stock-row__quantity">
      <span className="stock-row__number">{number}</span> <span className="stock-row__unit">{unit.join(' ')}</span>
    </p>
  )
}

// "Valor unitário R$ 120,00 · Total R$ 5.880,00": só para quem vê dinheiro. O total é quantidade vezes valor e
// não existe enquanto a quantidade não foi conferida.
function Price({ item }) {
  if (typeof item.unitPriceCents !== 'number') {
    return <p className="stock-row__price">{content.price.none}</p>
  }

  return (
    <p className="stock-row__price">
      <span>{content.price.unit(formatMoney(item.unitPriceCents))}</span>
      {item.status !== 'CHECK' && (
        <>
          {' · '}
          <span>{content.price.total(formatMoney(item.quantity * item.unitPriceCents))}</span>
        </>
      )}
    </p>
  )
}

/**
 * Cartão de produto de estoque (docs/design-painel-administrativo.md, 7.9.2). Em uso: nome, a quantidade
 * ("49 frascos") como informação principal, o chip "Em falta" (quantidade 0 conferida) ou "Conferir quantidade"
 * (veio do estoque antigo, sem quantidade), "Usado em: ...", o valor (só com `withMoney`: quem tem
 * `finance.view`; a recepção não tem a linha nem o espaço) e os botões "Repor" e "Corrigir" (no produto a
 * conferir, só "Informar quantidade"); no rodapé, "Histórico", "Editar" e "Remover". Removido: nome, o chip
 * "Removido" e só "Restaurar". Cada botão tem rótulo falado com o nome do produto, que começa pelo texto
 * visível. Sem conexão, nada que grava fica ativo.
 */
export function StockRow({ item, online, busy, withMoney, onRestock, onCorrect, onInform, onHistory, onEdit, onRemove, onRestore }) {
  const disabled = !online || busy
  const out = item.status === 'OUT'
  const check = item.status === 'CHECK'

  if (!item.active) {
    return (
      <li className="stock-row">
        <h3 className="stock-row__name">{item.name}</h3>
        <p className="stock-row__situation">
          <span className="stock-row__inactive">{content.removedChip}</span>
        </p>
        <div className="stock-row__footer">
          <Button
            icon={ArchiveRestore}
            disabled={disabled}
            aria-label={content.label(content.restore, item.name)}
            onClick={() => onRestore(item)}
          >
            {content.restore}
          </Button>
        </div>
      </li>
    )
  }

  return (
    <li className="stock-row" data-out={out ? 'true' : undefined}>
      <h3 className="stock-row__name">{item.name}</h3>
      <Quantity item={item} />

      {out && (
        <p className="stock-row__situation">
          <span className="stock-row__chip">
            <PackageX className="stock-row__icon" aria-hidden="true" strokeWidth={1.75} />
            {content.outChip}
          </span>
        </p>
      )}
      {check && (
        <p className="stock-row__situation">
          <span className="stock-row__chip stock-row__chip--check">
            <ClipboardCheck className="stock-row__icon" aria-hidden="true" strokeWidth={1.75} />
            {content.checkChip}
          </span>
        </p>
      )}

      <p className="stock-row__usage">
        {item.usage.length > 0 && `${content.usedIn.label}: `}
        {usedInText(item)}
      </p>

      {withMoney && <Price item={item} />}

      <div className="stock-row__actions">
        {check ? (
          <Button disabled={disabled} aria-label={content.label(content.inform, item.name)} onClick={() => onInform(item)}>
            {content.inform}
          </Button>
        ) : (
          <>
            <Button disabled={disabled} aria-label={content.label(content.restock, item.name)} onClick={() => onRestock(item)}>
              {content.restock}
            </Button>
            <Button
              disabled={disabled}
              aria-label={content.label(content.spoken.correct, item.name)}
              onClick={() => onCorrect(item)}
            >
              {content.correct}
            </Button>
          </>
        )}
      </div>

      <div className="stock-row__footer">
        <Button
          variant="ghost"
          icon={History}
          aria-label={content.label(content.history, item.name)}
          onClick={() => onHistory(item)}
        >
          {content.history}
        </Button>
        <Button
          variant="ghost"
          icon={Pencil}
          disabled={disabled}
          aria-label={content.label(content.edit, item.name)}
          onClick={() => onEdit(item)}
        >
          {content.edit}
        </Button>
        <Button
          variant="ghost"
          icon={Trash2}
          disabled={disabled}
          aria-label={content.label(content.remove, item.name)}
          onClick={() => onRemove(item)}
        >
          {content.remove}
        </Button>
      </div>
    </li>
  )
}
