import { PackageCheck, PackageX, Pencil, Undo2 } from 'lucide-react'
import { stockContent } from '../../content/stock.js'
import { describeStatus } from '../../utils/stock.js'
import { Button } from '../Button/Button.jsx'
import './StockRow.css'

const content = stockContent

function Status({ item }) {
  const text = describeStatus(item)

  if (item.status === 'OUT' && item.lastEvent) {
    return (
      <span className="stock-row__chip">
        <PackageX className="stock-row__icon" aria-hidden="true" strokeWidth={1.75} />
        {text}
      </span>
    )
  }

  if (item.lastEvent) {
    return (
      <span className="stock-row__status">
        <PackageCheck className="stock-row__icon" aria-hidden="true" strokeWidth={1.75} />
        {text}
      </span>
    )
  }

  return <span className="stock-row__status">{text}</span>
}

/**
 * Linha de item de estoque (docs/design-painel-administrativo.md, 6.13): nome, situação em texto com
 * ícone, "Acabou" e "Reposto" (o primeiro desabilitado com o item em falta, e o motivo escrito ao
 * lado), "Desfazer último registro" (só se houver registro) e "Editar". Item desativado: só a
 * situação e "Editar" (para reativar). Sem conexão, nada que grava fica ativo.
 */
export function StockRow({ item, online, busy, onRanOut, onRestocked, onUndo, onEdit }) {
  const out = item.status === 'OUT'
  const disabled = !online || busy

  return (
    <li className="stock-row" data-out={out && item.active ? 'true' : undefined}>
      <div className="stock-row__head">
        <h3 className="stock-row__name">{item.name}</h3>
        <Button
          variant="ghost"
          icon={Pencil}
          disabled={disabled}
          aria-label={content.label(content.edit, item.name)}
          onClick={() => onEdit(item)}
        >
          {content.edit}
        </Button>
      </div>

      <p className="stock-row__situation">
        <Status item={item} />
        {!item.active && <span className="stock-row__inactive">{content.inactive}</span>}
      </p>

      {item.active && (
        <div className="stock-row__actions">
          <Button
            disabled={disabled || out}
            aria-label={content.label(content.ranOut, item.name)}
            onClick={() => onRanOut(item)}
          >
            {content.ranOut}
          </Button>
          <Button disabled={disabled} aria-label={content.label(content.restocked, item.name)} onClick={() => onRestocked(item)}>
            {content.restocked}
          </Button>
          {out && <span className="stock-row__hint">{content.alreadyOut}</span>}
        </div>
      )}

      {item.active && item.lastEvent && (
        <div className="stock-row__undo">
          <Button
            variant="ghost"
            icon={Undo2}
            disabled={disabled}
            aria-label={content.label(content.undo, item.name)}
            onClick={() => onUndo(item)}
          >
            {content.undo}
          </Button>
        </div>
      )}
    </li>
  )
}
