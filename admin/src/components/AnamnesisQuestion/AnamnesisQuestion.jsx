import { TriangleAlert } from 'lucide-react'
import { useId } from 'react'
import { anamnesisContent } from '../../content/anamnesis.js'
import { MAX_LONG, MAX_SHORT } from '../../utils/anamnesisAnswers.js'
import { ChoiceField } from '../ChoiceField/ChoiceField.jsx'
import { OptionListField } from '../OptionListField/OptionListField.jsx'
import { TextAreaField } from '../TextAreaField/TextAreaField.jsx'
import { TextField } from '../TextField/TextField.jsx'
import './AnamnesisQuestion.css'

const YES_NO = [
  { value: 'yes', label: anamnesisContent.yes },
  { value: 'no', label: anamnesisContent.no },
]
// Resposta de saúde: sem corretor, sem preenchimento automático e sem sugestão do navegador.
const PRIVATE_INPUT = { autoComplete: 'off', spellCheck: false }

/**
 * Uma pergunta da ficha, com o campo certo para o tipo (docs/design-painel-administrativo.md, 19.6). O
 * texto da pergunta é a legenda (ou o rótulo), numerado; as não obrigatórias levam "(opcional)". O estado
 * é só da tela: `answer` e `onChange(resposta)` seguem o formato de utils/anamnesisAnswers.js. `error`
 * ("Responda esta pergunta.") aparece com ícone e texto.
 */
export function AnamnesisQuestion({ position, question, answer, onChange, error }) {
  const id = useId()
  const name = `q-${id}`
  const text = `${position}. ${question.label}`
  const legend = question.required ? (
    text
  ) : (
    <>
      {text} <span className="anamnesis-question__optional">({anamnesisContent.optional})</span>
    </>
  )

  if (question.type === 'SIM_NAO' || question.type === 'SIM_NAO_DETALHE') {
    const chosen = answer ? (answer.value ? 'yes' : 'no') : null

    return (
      <div className="anamnesis-question" data-invalid={error ? 'true' : undefined}>
        <ChoiceField
          legend={legend}
          name={name}
          options={YES_NO}
          value={chosen}
          onChange={(value) => onChange({ value: value === 'yes', detail: answer?.detail ?? '' })}
        />
        {error && <ErrorLine>{error}</ErrorLine>}
        {question.type === 'SIM_NAO_DETALHE' && answer?.value === true && (
          <TextField
            label={question.detailLabel}
            maxLength={MAX_SHORT}
            defaultValue={answer.detail ?? ''}
            {...PRIVATE_INPUT}
            onChange={(event) => onChange({ value: true, detail: event.target.value })}
          />
        )}
      </div>
    )
  }

  if (question.type === 'TEXTO_CURTO') {
    return (
      <div className="anamnesis-question">
        <TextField
          label={legend}
          maxLength={MAX_SHORT}
          defaultValue={answer ?? ''}
          error={error}
          {...PRIVATE_INPUT}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    )
  }

  if (question.type === 'TEXTO_LONGO') {
    return (
      <div className="anamnesis-question">
        <TextAreaField
          label={legend}
          maxLength={MAX_LONG}
          defaultValue={answer ?? ''}
          error={error}
          {...PRIVATE_INPUT}
          onChange={(event) => onChange(event.target.value)}
        />
      </div>
    )
  }

  const multiple = question.type === 'MULTIPLA_ESCOLHA'

  return (
    <div className="anamnesis-question">
      <OptionListField
        legend={text}
        name={name}
        optional={!question.required}
        multiple={multiple}
        options={question.options.map((option, index) => ({ value: index, label: option.label, exclusive: option.exclusive }))}
        value={answer ?? (multiple ? [] : null)}
        error={error}
        onChange={onChange}
      />
    </div>
  )
}

function ErrorLine({ children }) {
  return (
    <p className="anamnesis-question__error">
      <TriangleAlert className="anamnesis-question__error-icon" aria-hidden="true" strokeWidth={1.75} />
      <span>{children}</span>
    </p>
  )
}
