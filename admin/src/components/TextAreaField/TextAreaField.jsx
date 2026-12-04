import { TriangleAlert } from 'lucide-react'
import { useId, useState } from 'react'
import './TextAreaField.css'

/**
 * Texto longo com rótulo, dica, erro e contador "0/200" (docs/design-painel-administrativo.md,
 * 6.3). O contador NÃO é uma região `aria-live`: anunciar a cada tecla atrapalharia. `maxLength`
 * limita o texto; `ref` e as demais props vão para o <textarea>.
 */
export function TextAreaField({ label, hint, error, maxLength, onChange, ref, ...textareaProps }) {
  const id = useId()
  const hintId = `${id}-hint`
  const errorId = `${id}-error`
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined
  const [count, setCount] = useState(textareaProps.defaultValue?.length ?? 0)

  return (
    <div className="textarea-field">
      <label className="textarea-field__label" htmlFor={id}>
        {label}
      </label>
      {hint && (
        <p id={hintId} className="textarea-field__hint">
          {hint}
        </p>
      )}
      <textarea
        ref={ref}
        id={id}
        className="textarea-field__input"
        rows={3}
        maxLength={maxLength}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
        onChange={(event) => {
          setCount(event.target.value.length)
          onChange?.(event)
        }}
        {...textareaProps}
      />
      {maxLength && <p className="textarea-field__count">{`${count}/${maxLength}`}</p>}
      {error && (
        <p id={errorId} className="textarea-field__error">
          <TriangleAlert className="textarea-field__error-icon" aria-hidden="true" strokeWidth={1.75} />
          <span>{error}</span>
        </p>
      )}
    </div>
  )
}
