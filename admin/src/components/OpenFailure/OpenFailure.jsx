import { incomeContent } from '../../content/finance.js'
import { Button } from '../Button/Button.jsx'
import { Notice } from '../Notice/Notice.jsx'
import './OpenFailure.css'

/**
 * Aviso de que o pacote de um diálogo não baixou (rede ruim), com "Tentar de novo". Fica na própria tela,
 * junto dos botões: a Agenda e o Financeiro continuam de pé.
 */
export function OpenFailure({ onRetry }) {
  return (
    <div className="open-failure">
      <Notice tone="error">{incomeContent.openFailed}</Notice>
      <Button onClick={onRetry}>{incomeContent.openRetry}</Button>
    </div>
  )
}
