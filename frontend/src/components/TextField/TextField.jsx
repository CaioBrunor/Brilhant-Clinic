import { CircleAlert } from 'lucide-react'
import { useId } from 'react'
import './TextField.css'

/**
 * Campo de texto com rótulo visível, dica e erro. O erro e a dica ficam ligados ao campo por
 * aria-describedby e o campo ganha aria-invalid. `action` é um controle extra dentro da caixa
 * (por exemplo, o botão de mostrar a senha). `ref` e as demais props vão para o <input>.
 */
export function TextField({ label, hint, error, action, ref, ...inputProps }) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className="text-field">
      <label className="text-field__label" htmlFor={id}>
        {label}
      </label>
      <div className="text-field__control">
        <input
          ref={ref}
          id={id}
          className={action ? 'text-field__input text-field__input--with-action' : 'text-field__input'}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          {...inputProps}
        />
        {action}
      </div>
      {hint && (
        <p id={hintId} className="text-field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="text-field__error">
          <CircleAlert className="text-field__error-icon" aria-hidden="true" strokeWidth={1.5} />
          <span>{error}</span>
        </p>
      )}
    </div>
  )
}
