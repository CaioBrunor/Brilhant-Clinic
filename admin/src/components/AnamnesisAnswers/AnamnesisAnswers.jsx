import { anamnesisContent } from '../../content/anamnesis.js'
import { isAnswered, isVisible } from '../../utils/anamnesisAnswers.js'
import './AnamnesisAnswers.css'

const content = anamnesisContent

// "Sim" com o detalhe como "Sim: Dipirona"; as demais respostas como texto simples (nunca como HTML).
function renderAnswer(question, answer) {
  if (!isAnswered(question, answer)) {
    return <span className="anamnesis-answers__empty">{content.unanswered}</span>
  }

  if (question.type === 'SIM_NAO' || question.type === 'SIM_NAO_DETALHE') {
    if (!answer.value) {
      return content.no
    }

    return answer.detail ? content.record.yesDetail(answer.detail) : content.yes
  }

  if (question.type === 'ESCOLHA_UNICA') {
    return question.options[answer]?.label ?? content.unanswered
  }

  if (question.type === 'MULTIPLA_ESCOLHA') {
    return (
      <ul role="list">
        {answer.map((index) => (
          <li key={index}>{question.options[index]?.label}</li>
        ))}
      </ul>
    )
  }

  return <span className="anamnesis-answers__text">{answer}</span>
}

/**
 * Perguntas e respostas de uma ficha, como texto (docs/design-painel-administrativo.md, 19.6): a
 * pergunta em negrito e a resposta embaixo; "Não respondida" em tom de apoio; pergunta condicional
 * escondida não aparece. Tudo entra como texto do React: enunciado, opção e resposta nunca são HTML.
 */
export function AnamnesisAnswers({ questions, answers }) {
  return (
    <dl className="anamnesis-answers">
      {questions.map((question, index) =>
        isVisible(questions, answers, index) ? (
          <div key={index} className="anamnesis-answers__item">
            <dt>
              {index + 1}. {question.label}
            </dt>
            <dd>{renderAnswer(question, answers[index])}</dd>
          </div>
        ) : null,
      )}
    </dl>
  )
}
