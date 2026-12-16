import { useContext, useEffect, useRef } from 'react'
import { routes } from '../../content/navigation.js'
import { stockContent } from '../../content/stock.js'
import { StaffAuthContext } from '../../contexts/staffAuthContext.js'
import { hasPermission } from '../../utils/permissions.js'
import { formatQuantity } from '../../utils/stock.js'
import { Button } from '../Button/Button.jsx'
import { Notice } from '../Notice/Notice.jsx'
import './StockAlertsNotice.css'

const content = stockContent.alerts

/**
 * Aviso dos produtos que acabaram com a consulta (`stockAlerts`, docs/design-painel-administrativo.md, 7.9.2):
 * "Ácido hialurônico acabou com esta consulta." ou, se faltou, "…acabou: faltou 1 frasco para esta consulta.".
 * Vários produtos: o título "Produtos que acabaram com esta consulta" e uma frase por produto. Fecha com a
 * frase de conferir o estoque e, para quem tem `stock.manage`, o link "Ir para o Estoque".
 * Não tem dinheiro e é igual para os dois perfis. `focus` leva o foco ao aviso (a folha e o diálogo o usam, para
 * o leitor de tela ouvi-lo antes de fechar). Sem alertas, não mostra nada.
 */
export function StockAlertsNotice({ alerts, focus = false }) {
  const ref = useRef(null)
  // Fora de uma sessão (nos testes de peças soltas), sem permissão: o link para o Estoque não aparece.
  const auth = useContext(StaffAuthContext)
  const canGoToStock = hasPermission(auth?.permissions, 'stock.manage')

  useEffect(() => {
    if (focus) {
      ref.current?.focus()
    }
  }, [focus])

  if (!alerts || alerts.length === 0) {
    return null
  }

  const sentences = alerts.map((alert) => content.one(alert.name, formatQuantity(alert.shortfall, alert.unit), alert.shortfall))

  return (
    <div ref={ref} className="stock-alerts" tabIndex={focus ? -1 : undefined}>
      <Notice tone="warning">
        <div className="stock-alerts__body">
          {sentences.length === 1 ? (
            <p>{sentences[0]}</p>
          ) : (
            <>
              <p className="stock-alerts__title">{content.many}</p>
              <ul className="stock-alerts__list">
                {sentences.map((sentence) => (
                  <li key={sentence}>{sentence}</li>
                ))}
              </ul>
            </>
          )}
          <p>{content.check}</p>
          {canGoToStock && (
            <Button variant="ghost" to={routes.stock}>
              {content.goToStock}
            </Button>
          )}
        </div>
      </Notice>
    </div>
  )
}
