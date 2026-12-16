import { Check } from 'lucide-react'
import { useId } from 'react'
import { switchContent } from '../../content/fields.js'
import './SwitchField.css'

/**
 * Interruptor liga e desliga (docs/design-painel-administrativo.md, 19.1): a linha inteira é o alvo
 * (mínimo de 56 px), o rótulo e a dica à esquerda e o controle à direita, com a palavra do estado
 * embaixo dele. É um `<input type="checkbox" role="switch">`: Espaço liga e desliga e o leitor de tela
 * diz "interruptor, ligado". O estado não depende da cor: posição do polegar, `Check` e a palavra
 * ("Ligado" e "Desligado"), que fica escondida do leitor de tela porque o `role` já diz o estado.
 * Desabilitado, o motivo vai escrito na `hint`. `stateLabels` troca as palavras ("Ligada" e "Desligada").
 * `ref` e as demais props vão para o <input> (compatível com `register` do React Hook Form).
 */
export function SwitchField({ label, hint, stateLabels = switchContent.stateLabels, checked, ref, ...inputProps }) {
  const id = useId()
  const labelId = `${id}-label`
  const hintId = `${id}-hint`
  // Controlado (`checked`) ou solto (`register`): no solto, a palavra segue o estado real do input.
  const controlled = checked !== undefined

  return (
    <label className="switch-field">
      <span className="switch-field__text">
        <span id={labelId} className="switch-field__label">{label}</span>
        {hint && (
          <span id={hintId} className="switch-field__hint">
            {hint}
          </span>
        )}
      </span>
      <span className="switch-field__control">
        <span className="switch-field__track">
          {/* oxlint-disable jsx-a11y/role-has-required-aria-props -- o `checked` nativo já diz o estado ao leitor de tela */}
          <input
            ref={ref}
            type="checkbox"
            role="switch"
            className="switch-field__input"
            aria-labelledby={labelId}
            aria-describedby={hint ? hintId : undefined}
            checked={controlled ? checked : undefined}
            {...inputProps}
          />
          {/* oxlint-enable jsx-a11y/role-has-required-aria-props */}
          <Check className="switch-field__check" aria-hidden="true" strokeWidth={3} />
        </span>
        <span className="switch-field__state">
          <span className="switch-field__state-on" aria-hidden="true">
            {stateLabels[0]}
          </span>
          <span className="switch-field__state-off" aria-hidden="true">
            {stateLabels[1]}
          </span>
        </span>
      </span>
    </label>
  )
}
