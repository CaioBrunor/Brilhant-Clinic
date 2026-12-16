import { fieldContent } from '../../content/fields.js'
import { applyMask, moneyMask } from '../../utils/inputMask.js'
import { formatMoneyInput, parseMoney } from '../../utils/money.js'
import { TextField } from '../TextField/TextField.jsx'
import './MoneyField.css'

/**
 * Campo de dinheiro (docs/design-painel-administrativo.md, 6.3 e 7.9.3): o "R$" fica DENTRO da caixa e
 * FORA do `<input>`, o teclado é decimal e o texto vai à direita, em algarismos tabulares. A pessoa digita
 * só números e o campo se formata sozinho (`moneyMask`): "1200" vira "1.200" e vale R$ 1.200,00; os
 * centavos só entram com a vírgula ("120,5"). A máscara roda ANTES do `onChange` de quem usa (o React
 * Hook Form lê o valor já formatado), então os chamadores continuam com `{...register('campo')}`. Ao sair
 * do campo, uma vírgula solta no fim sai e um valor claro é mostrado com os centavos ("1.234,56"). Quem lê
 * os centavos é `parseMoney`. Aceita as props do TextField (`ref`, `onBlur`...).
 */
export function MoneyField({ onChange, onBlur, hint = fieldContent.moneyHint, ...props }) {
  function maskOnChange(event) {
    applyMask(moneyMask, event)
    onChange?.(event)
  }

  function formatOnBlur(event) {
    if (event.target.value.endsWith(',')) {
      event.target.value = event.target.value.slice(0, -1)
    }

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
      onChange={maskOnChange}
      onBlur={formatOnBlur}
      action={
        <span className="money-field__prefix" aria-hidden="true">
          R$
        </span>
      }
    />
  )
}
