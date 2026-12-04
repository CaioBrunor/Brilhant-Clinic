import { Check } from 'lucide-react'
import './ChoiceField.css'

/**
 * Escolha curta entre poucas opções, em segmentos de 44 px lado a lado
 * (docs/design-painel-administrativo.md, 6.3): rádios nativos (as setas navegam) dentro de um
 * `<fieldset>` com `<legend>`. O marcado tem o degradê âmbar e champagne, texto escuro, peso e um `Check`: o estado nunca
 * depende só da cor. `options`: `[{ value, label }]`; `name`, `value` e `onChange` como num grupo de
 * rádios controlado.
 */
export function ChoiceField({ legend, name, options, value, onChange }) {
  return (
    <fieldset className="choice-field">
      <legend className="choice-field__legend">{legend}</legend>
      <div className="choice-field__options">
        {options.map((option) => (
          <label key={option.value} className="choice-field__option">
            <input
              type="radio"
              className="choice-field__input"
              name={name}
              value={option.value}
              checked={value === option.value}
              onChange={() => onChange(option.value)}
            />
            <Check className="choice-field__check" aria-hidden="true" strokeWidth={2} />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
