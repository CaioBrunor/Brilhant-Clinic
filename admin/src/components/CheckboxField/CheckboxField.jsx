import { useId } from 'react'
import './CheckboxField.css'

/**
 * Caixa de seleção com o rótulo inteiro clicável (alvo de 44 px, sem zona morta) e dica opcional.
 * `ref` e as demais props vão para o <input>.
 */
export function CheckboxField({ label, hint, ref, ...inputProps }) {
  const hintId = useId()

  return (
    <div className="checkbox-field">
      <label className="checkbox-field__label">
        <input
          ref={ref}
          type="checkbox"
          className="checkbox-field__input"
          aria-describedby={hint ? hintId : undefined}
          {...inputProps}
        />
        <span>{label}</span>
      </label>
      {hint && (
        <p id={hintId} className="checkbox-field__hint">
          {hint}
        </p>
      )}
    </div>
  )
}
