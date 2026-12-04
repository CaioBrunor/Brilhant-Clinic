import { ChevronDown, TriangleAlert } from 'lucide-react'
import { useId } from 'react'
import './SelectField.css'

/**
 * Lista de escolha nativa (o seletor do celular), com rótulo, dica e erro como o TextField
 * (docs/design-painel-administrativo.md, 6.3). As opções vêm como `children` (`<option>` e
 * `<optgroup>`). `ref` e as demais props vão para o <select>.
 */
export function SelectField({ label, hint, error, children, ref, ...selectProps }) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className="select-field">
      <label className="select-field__label" htmlFor={id}>
        {label}
      </label>
      {hint && (
        <p id={hintId} className="select-field__hint">
          {hint}
        </p>
      )}
      <div className="select-field__control">
        <select
          ref={ref}
          id={id}
          className="select-field__select"
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={describedBy}
          {...selectProps}
        >
          {children}
        </select>
        <ChevronDown className="select-field__chevron" aria-hidden="true" strokeWidth={1.75} />
      </div>
      {error && (
        <p id={errorId} className="select-field__error">
          <TriangleAlert className="select-field__error-icon" aria-hidden="true" strokeWidth={1.75} />
          <span>{error}</span>
        </p>
      )}
    </div>
  )
}
