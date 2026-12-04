import { fieldContent } from '../../content/fields.js'
import { formatMoneyInput, parseMoney } from '../../utils/money.js'
import { TextField } from '../TextField/TextField.jsx'
import './MoneyField.css'

/**
 * Campo de dinheiro (docs/design-painel-administrativo.md, 6.3): o "R$" fica DENTRO da caixa e
 * FORA do `<input>`, o teclado é decimal e o texto vai à direita, em algarismos tabulares. Aceita
 * "1.234,56", "1234,56" e "1234". Ao sair do campo, um valor claro é mostrado formatado
 * ("1.234,56"); um texto que não é valor fica como está, para o formulário mostrar o erro em vez de
 * adivinhar. Quem lê os centavos é `parseMoney`. Aceita as props do TextField (`ref`, `onBlur`...).
 */
export function MoneyField({ onBlur, hint = fieldContent.moneyHint, ...props }) {
  function formatOnBlur(event) {
    const cents = parseMoney(event.target.value)

    if (cents !== null) {
      event.target.value = formatMoneyInput(cents)
    }

    onBlur?.(event)
  }

  return (
    <TextField
      {...props}
      hint={hint}
      className="money-field"
      inputMode="decimal"
      autoComplete="off"
      placeholder={fieldContent.moneyPlaceholder}
      onBlur={formatOnBlur}
      action={
        <span className="money-field__prefix" aria-hidden="true">
          R$
        </span>
      }
    />
  )
}
