import { TriangleAlert } from 'lucide-react'
import { useId } from 'react'
import './TextField.css'

/**
 * Campo com rótulo sempre visível, dica e erro (docs/design-painel-administrativo.md, 6.3).
 * A dica e o erro ficam ligados ao campo por aria-describedby e o campo ganha aria-invalid.
 * `action` é um controle extra dentro da caixa (por exemplo, mostrar a senha). `ref` e as
 * demais props vão para o <input>.
 */
export function TextField({ label, hint, error, action, className, ref, ...inputProps }) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined
  const inputClasses = ['text-field__input', action && 'text-field__input--with-action', className]
    .filter(Boolean)
    .join(' ')

  return (
    <div className="text-field">
      <label className="text-field__label" htmlFor={id}>
        {label}
      </label>
      {hint && (
        <p id={hintId} className="text-field__hint">
          {hint}
        </p>
      )}
      <div className="text-field__control">
        <input
          ref={ref}
          id={id}
          className={inputClasses}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          {...inputProps}
        />
        {action}
      </div>
      {error && (
        <p id={errorId} className="text-field__error">
          <TriangleAlert className="text-field__error-icon" aria-hidden="true" strokeWidth={1.75} />
          <span>{error}</span>
        </p>
      )}
    </div>
  )
}
