import { ChevronDown, ChevronUp, Plus, Trash2, X } from 'lucide-react'
import { useId } from 'react'
import { anamnesisContent } from '../../content/anamnesis.js'
import {
  conditionChoices,
  MAX_DETAIL_LABEL,
  MAX_OPTION,
  MAX_OPTIONS,
  MAX_QUESTION,
  newOption,
  showWhenToValue,
  usesOptions,
  valueToShowWhen,
} from '../../utils/anamnesisTemplate.js'
import { Button } from '../Button/Button.jsx'
import { CheckboxField } from '../CheckboxField/CheckboxField.jsx'
import { SelectField } from '../SelectField/SelectField.jsx'
import { TextAreaField } from '../TextAreaField/TextAreaField.jsx'
import { TextField } from '../TextField/TextField.jsx'
import './QuestionBlock.css'

const content = anamnesisContent.editor.question
const types = anamnesisContent.types
// Texto de um modelo nunca é conteúdo de uma ficha, mas é texto digitado: sem corretor nem sugestão do navegador.
const PRIVATE_INPUT = { autoComplete: 'off', spellCheck: false }

function ReadOnlyDetails({ question, previous }) {
  const when = question.showWhen
  const condition =
    when === null
      ? null
      : 'answer' in when
        ? content.onlyIfYes
        : content.onlyIf(previous?.options[when.optionIndex]?.label ?? '')

  return (
    <dl className="question-block__facts">
      <div>
        <dt>{content.type}</dt>
        <dd>{types[question.type]}</dd>
      </div>
      {question.detailLabel && (
        <div>
          <dt>{content.readOnlyDetail}</dt>
          <dd>{question.detailLabel}</dd>
        </div>
      )}
      {question.options.length > 0 && (
        <div>
          <dt>{content.readOnlyOptions}</dt>
          <dd>
            <ul role="list">
              {question.options.map((option) => (
                <li key={option.label}>{option.label}</li>
              ))}
            </ul>
          </dd>
        </div>
      )}
      {condition && (
        <div>
          <dt>{content.readOnlyCondition}</dt>
          <dd>{condition}</dd>
        </div>
      )}
      <div>
        <dt>{content.readOnlyRequired}</dt>
        <dd>{question.required ? content.readOnlyRequiredYes : content.readOnlyRequiredNo}</dd>
      </div>
    </dl>
  )
}

/**
 * Uma pergunta do modelo (docs/design-painel-administrativo.md, 19.5): bloco recolhível. O cabeçalho tem o
 * botão do título (`aria-expanded`) e os três botões Subir, Descer e Excluir; Subir na primeira e Descer
 * na última usam `aria-disabled` (sem `disabled`) para o foco não se perder quando a pergunta chega ao
 * limite. Todo botão que move leva `data-focus`: a tela devolve o foco a ele depois de reordenar.
 * `readOnly` (modelo pronto) mostra o mesmo bloco como texto, sem Subir, Descer nem Excluir.
 * `errors` são as mensagens de `validateDraft` desta pergunta; `previous` é a pergunta anterior (para a condição).
 */
export function QuestionBlock({
  question,
  position,
  total,
  expanded,
  readOnly = false,
  errors,
  previous,
  siblings,
  onToggle,
  onChange,
  onMove,
  onRemove,
  onChangeType,
  onRemoveOption,
}) {
  const id = useId()
  const bodyId = `${id}-body`
  const choices = siblings ? conditionChoices(siblings, position - 1) : null
  const summaryText = content.summary(types[question.type], question.required)
  const first = position === 1
  const last = position === total

  function patchOption(uid, patch) {
    onChange({ options: question.options.map((option) => (option.uid === uid ? { ...option, ...patch } : option)) })
  }

  return (
    <li className="question-block" data-uid={question.uid}>
      <div className="question-block__header">
        <button
          type="button"
          className="question-block__toggle"
          aria-expanded={expanded}
          aria-controls={bodyId}
          data-focus={`${question.uid}:toggle`}
          onClick={onToggle}
        >
          <span className="question-block__number">{content.number(position)}</span>
          <span className="question-block__label">{question.label.trim() || content.untitled}</span>
          <span className="question-block__summary">{summaryText}</span>
          <ChevronDown className="question-block__chevron" aria-hidden="true" strokeWidth={1.75} />
        </button>

        {!readOnly && (
          <div className="question-block__actions">
            <Button
              variant="icon"
              icon={ChevronUp}
              aria-label={content.upLabel(position)}
              aria-disabled={first || undefined}
              data-focus={`${question.uid}:up`}
              onClick={() => !first && onMove(-1)}
            />
            <Button
              variant="icon"
              icon={ChevronDown}
              aria-label={content.downLabel(position)}
              aria-disabled={last || undefined}
              data-focus={`${question.uid}:down`}
              onClick={() => !last && onMove(1)}
            />
            <Button variant="icon" icon={Trash2} aria-label={content.removeLabel(position)} onClick={onRemove} />
          </div>
        )}
      </div>

      <div id={bodyId} className="question-block__body" hidden={!expanded}>
        {expanded && readOnly && <ReadOnlyDetails question={question} previous={previous} />}

        {expanded && !readOnly && (
          <div className="question-block__fields">
            <TextAreaField
              label={content.label}
              maxLength={MAX_QUESTION}
              defaultValue={question.label}
              error={errors?.label}
              data-field={`${question.uid}:label`}
              {...PRIVATE_INPUT}
              onChange={(event) => onChange({ label: event.target.value })}
            />

            <SelectField label={content.type} value={question.type} onChange={(event) => onChangeType(event.target.value)}>
              {Object.entries(types).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </SelectField>

            {question.type === 'SIM_NAO_DETALHE' && (
              <TextField
                label={content.detailLabel}
                hint={content.detailHint}
                maxLength={MAX_DETAIL_LABEL}
                defaultValue={question.detailLabel}
                error={errors?.detailLabel}
                {...PRIVATE_INPUT}
                onChange={(event) => onChange({ detailLabel: event.target.value })}
              />
            )}

            {usesOptions(question.type) && (
              <fieldset className="question-block__options">
                <legend>{content.readOnlyOptions}</legend>
                {question.options.map((option, optionIndex) => (
                  <div key={option.uid} className="question-block__option">
                    <div className="question-block__option-row">
                      <TextField
                        label={content.option(optionIndex + 1)}
                        maxLength={MAX_OPTION}
                        defaultValue={option.label}
                        error={errors?.options?.[optionIndex]}
                        data-field={`${option.uid}:option`}
                        {...PRIVATE_INPUT}
                        onChange={(event) => patchOption(option.uid, { label: event.target.value })}
                      />
                      <Button
                        variant="icon"
                        icon={X}
                        aria-label={content.removeOption(optionIndex + 1)}
                        onClick={() => onRemoveOption(optionIndex)}
                      />
                    </div>
                    {question.type === 'MULTIPLA_ESCOLHA' && (
                      <CheckboxField
                        label={content.exclusive}
                        checked={option.exclusive}
                        onChange={(event) => patchOption(option.uid, { exclusive: event.target.checked })}
                      />
                    )}
                  </div>
                ))}
                {errors?.optionList && <p className="question-block__error">{errors.optionList}</p>}
                <Button
                  variant="ghost"
                  icon={Plus}
                  disabled={question.options.length >= MAX_OPTIONS}
                  data-focus={`${question.uid}:addOption`}
                  onClick={() => onChange({ options: [...question.options, newOption()] })}
                >
                  {content.addOption}
                </Button>
              </fieldset>
            )}

            {choices && (
              <SelectField
                label={content.showWhen}
                value={showWhenToValue(question.showWhen)}
                onChange={(event) => onChange({ showWhen: valueToShowWhen(event.target.value) })}
              >
                <option value="">{content.always}</option>
                {choices.map((choice) => (
                  <option key={choice.value} value={choice.value}>
                    {choice.label}
                  </option>
                ))}
              </SelectField>
            )}

            <CheckboxField
              label={content.required}
              checked={question.required}
              onChange={(event) => onChange({ required: event.target.checked })}
            />
          </div>
        )}
      </div>
    </li>
  )
}
