import { ChevronDown, ChevronRight } from 'lucide-react'
import { useId } from 'react'
import { stockContent } from '../../content/stock.js'
import { Button } from '../Button/Button.jsx'
import './StockRemovedSection.css'

const content = stockContent.removedSection

/**
 * "Produtos removidos (N)" (docs/design-painel-administrativo.md, 7.9.1): o título é o botão que abre e
 * fecha a seção (`aria-expanded`, `aria-controls`). Aberta, mostra a frase de apoio e os cartões
 * (`children`). Quem usa decide quando ela existe (só com N maior que zero) e guarda se está aberta.
 */
export function StockRemovedSection({ count, open, onToggle, children }) {
  const bodyId = useId()

  return (
    <section className="stock-removed">
      <h2>
        <Button
          variant="ghost"
          icon={open ? ChevronDown : ChevronRight}
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onToggle}
        >
          {content.title(count)}
        </Button>
      </h2>
      <div id={bodyId} className="stock-removed__body">
        {open && (
          <>
            <p className="stock-removed__note">{content.note}</p>
            {children}
          </>
        )}
      </div>
    </section>
  )
}
