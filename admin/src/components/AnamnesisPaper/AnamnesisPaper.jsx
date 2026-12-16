import emblem from '../../assets/brand/emblem.webp'
import { anamnesisContent } from '../../content/anamnesis.js'
import { isAnswered, isVisible } from '../../utils/anamnesisAnswers.js'
import './AnamnesisPaper.css'
import './print.css'

const content = anamnesisContent.print
const BLANK_LONG_LINES = 3

// A marca é um X de texto dentro da caixa ou do círculo, não um fundo: fundo some com "gráficos de fundo"
// desligado e o X sai em qualquer impressora. A caixa é decoração (`aria-hidden`); o estado vai em texto oculto.
function Mark({ shape, marked }) {
  return (
    <span className={`paper__mark paper__mark--${shape}`} aria-hidden="true">
      {marked ? 'X' : ''}
    </span>
  )
}

function Option({ shape, label, marked, filled }) {
  return (
    <li className="paper__option" data-marked={filled && marked ? 'true' : undefined}>
      <Mark shape={shape} marked={filled && marked} />
      <span>{label}</span>
      {filled && <span className="visually-hidden"> ({marked ? content.marked : content.notMarked})</span>}
    </li>
  )
}

function Line({ children, long = false }) {
  return <p className={long ? 'paper__line paper__line--long' : 'paper__line'}>{children}</p>
}

function Body({ question, answer, filled }) {
  if (filled && !isAnswered(question, answer)) {
    return <p className="paper__unanswered">{content.unanswered}</p>
  }

  if (question.type === 'SIM_NAO' || question.type === 'SIM_NAO_DETALHE') {
    const yes = filled && answer.value === true
    const no = filled && answer.value === false

    return (
      <>
        <ul className="paper__yesno" role="list">
          <Option shape="box" label={content.yes} marked={yes} filled={filled} />
          <Option shape="box" label={content.no} marked={no} filled={filled} />
        </ul>
        {question.type === 'SIM_NAO_DETALHE' && (!filled || yes) && (
          <div className="paper__detail">
            <span className="paper__detail-label">{question.detailLabel}</span>
            <Line>{filled ? answer.detail : null}</Line>
          </div>
        )}
      </>
    )
  }

  if (question.type === 'TEXTO_CURTO') {
    return <Line>{filled ? answer : null}</Line>
  }

  if (question.type === 'TEXTO_LONGO') {
    return filled ? (
      <p className="paper__long">{answer}</p>
    ) : (
      <>
        {Array.from({ length: BLANK_LONG_LINES }, (_, index) => (
          <Line key={index} long />
        ))}
      </>
    )
  }

  const multiple = question.type === 'MULTIPLA_ESCOLHA'
  const chosen = filled ? (multiple ? answer : [answer]) : []

  return (
    <ul className="paper__options" role="list">
      {question.options.map((option, index) => (
        <Option key={index} shape={multiple ? 'box' : 'circle'} label={option.label} marked={chosen.includes(index)} filled={filled} />
      ))}
    </ul>
  )
}

/**
 * A folha A4 da anamnese, em branco ou preenchida (docs/design-painel-administrativo.md, 19.7). Uma `<table>`
 * de verdade com `<thead>` e `<tfoot>`: só ela repete o cabeçalho e o rodapé em cada página impressa. Cada
 * pergunta cabe inteira numa página; a marca é um X de texto; o papel é sempre claro e usa só as cores
 * primitivas. A tela mostra exatamente o que sai no papel. Tudo entra como texto do React: enunciado, opção e
 * resposta nunca são HTML. O selo "Provisório" nunca sai aqui.
 *
 * `answers` (a mesma lista de `questions`, por posição) liga o modo preenchido; sem ele a folha sai em branco,
 * com a pergunta condicional sempre impressa (na preenchida, só se a condição foi cumprida).
 */
export function AnamnesisPaper({ title, questions, answers = null, patientName = null, date = null, professionalName = null }) {
  const filled = answers !== null

  return (
    <article className="paper">
      <table className="paper__table" role="presentation">
        <thead>
          <tr>
            {/* oxlint-disable-next-line jsx-a11y/control-has-associated-label -- célula de uma tabela de layout (role="presentation"), não um controle */}
            <td>
              <div className="paper__header">
                <img className="paper__emblem" src={emblem} alt="" width="40" height="40" />
                <div className="paper__identity">
                  <p className="paper__clinic">{content.clinic}</p>
                  <h1 className="paper__title">{content.heading(title)}</h1>
                </div>
                <dl className="paper__who">
                  <div>
                    <dt>{content.patient}</dt>
                    <dd>{filled ? patientName : null}</dd>
                  </div>
                  <div>
                    <dt>{content.date}</dt>
                    <dd>{filled ? date : null}</dd>
                  </div>
                </dl>
              </div>
            </td>
          </tr>
        </thead>

        <tbody>
          <tr>
            <td>
              <ol className="paper__questions" role="list">
                {questions.map((question, index) =>
                  filled && !isVisible(questions, answers, index) ? null : (
                    <li key={index} className="paper__question">
                      <p className="paper__label">
                        {index + 1}. {question.label}
                      </p>
                      <Body question={question} answer={filled ? answers[index] : null} filled={filled} />
                    </li>
                  ),
                )}
              </ol>
              <div className="paper__sign">
                <div>
                  <p className="paper__sign-line" />
                  <p className="paper__sign-label">{content.patientSignature}</p>
                </div>
                <div>
                  <p className="paper__sign-line" />
                  <p className="paper__sign-label">{content.professionalSignature}</p>
                  {filled && professionalName && <p className="paper__sign-name">{professionalName}</p>}
                </div>
              </div>
            </td>
          </tr>
        </tbody>

        <tfoot>
          <tr>
            <td>
              <p className="paper__footer">
                {content.footer(title)}
                {filled && ` · ${content.footerFilled}`}
              </p>
            </td>
          </tr>
        </tfoot>
      </table>
    </article>
  )
}
