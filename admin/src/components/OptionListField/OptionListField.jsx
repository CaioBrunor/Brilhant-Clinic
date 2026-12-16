import { TriangleAlert } from 'lucide-react'
import { useId, useState } from 'react'
import { optionListContent } from '../../content/fields.js'
import './OptionListField.css'

/**
 * Lista de opções de uma pergunta (docs/design-painel-administrativo.md, 19.6): `<fieldset>` com
 * `<legend>`, uma linha de 44 px por opção com o controle nativo (rádio, ou caixa com `multiple`) e
 * o texto, que quebra linha. A opção marcada ganha borda de 2 px além do controle. Coluna única.
 * `options`: `[{ value, label, exclusive? }]`. Escolha única: `value` é o valor da opção (ou null) e
 * `onChange(valor)`. Múltipla: `value` é a lista de valores e `onChange(lista)`, na ordem das opções;
 * marcar uma opção `exclusive` desmarca as outras e marcar outra desmarca a exclusiva, com um aviso
 * falado (`<output>`). `optional` põe "(opcional)" na legenda; `error` mostra o texto com ícone.
 */
export function OptionListField({ legend, name, options, multiple = false, value, onChange, error, optional = false }) {
  const id = useId()
  const errorId = `${id}-error`
  const [announcement, setAnnouncement] = useState('')
  const selected = multiple ? (value ?? []) : []

  function toggle(option) {
    const marked = selected.includes(option.value)

    if (marked) {
      setAnnouncement('')
      onChange(selected.filter((item) => item !== option.value))
      return
    }

    const cleared = options.filter((other) => selected.includes(other.value) && (option.exclusive || other.exclusive))
    const kept = options.filter(
      (other) => other.value === option.value || (selected.includes(other.value) && !option.exclusive && !other.exclusive),
    )

    if (cleared.length === 0) {
      setAnnouncement('')
    } else {
      setAnnouncement(
        option.exclusive ? optionListContent.othersCleared : optionListContent.exclusiveCleared(cleared[0].label),
      )
    }

    onChange(kept.map((item) => item.value))
  }

  return (
    <fieldset
      className="option-list-field"
      aria-invalid={error ? 'true' : undefined}
      aria-describedby={error ? errorId : undefined}
    >
      <legend className="option-list-field__legend">
        {legend}
        {optional && <span className="option-list-field__optional"> {optionListContent.optional}</span>}
      </legend>
      <div className="option-list-field__options">
        {options.map((option) => (
          <label key={option.value} className="option-list-field__option">
            <input
              type={multiple ? 'checkbox' : 'radio'}
              className="option-list-field__input"
              name={name ?? id}
              value={option.value}
              checked={multiple ? selected.includes(option.value) : value === option.value}
              onChange={() => (multiple ? toggle(option) : onChange(option.value))}
            />
            <span>{option.label}</span>
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} className="option-list-field__error">
          <TriangleAlert className="option-list-field__error-icon" aria-hidden="true" strokeWidth={1.75} />
          <span>{error}</span>
        </p>
      )}
      <output className="visually-hidden">{announcement}</output>
    </fieldset>
  )
}
