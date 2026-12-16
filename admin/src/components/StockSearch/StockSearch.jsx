import { stockContent } from '../../content/stock.js'
import { Button } from '../Button/Button.jsx'
import { TextField } from '../TextField/TextField.jsx'
import './StockSearch.css'

const content = stockContent.search

/**
 * Busca de produtos (docs/design-painel-administrativo.md, 7.9.1): campo "Buscar produto", o resultado
 * numa região viva (`<output>`, sempre na árvore, para o leitor de tela anunciar a mudança) e "Limpar
 * busca". `count` é quantos produtos a busca achou; Esc limpa o campo.
 */
export function StockSearch({ query, count, onChange }) {
  const term = query.trim()

  return (
    <div className="stock-search">
      <TextField
        type="search"
        label={content.label}
        value={query}
        autoComplete="off"
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape' && query) {
            event.preventDefault()
            onChange('')
          }
        }}
      />
      <output className="stock-search__found">{term && (count > 0 ? content.found(count) : content.none(term))}</output>
      {term && (
        <Button variant="ghost" onClick={() => onChange('')}>
          {content.clear}
        </Button>
      )}
    </div>
  )
}
