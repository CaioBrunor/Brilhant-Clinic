import { Lock } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useBlocker } from 'react-router'
import { anamnesisContent } from '../../content/anamnesis.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { useSessionRenewal } from '../../hooks/useSessionRenewal.js'
import { buildAnswers, isVisible, missingRequired, requiredProgress } from '../../utils/anamnesisAnswers.js'
import { AnamnesisQuestion } from '../AnamnesisQuestion/AnamnesisQuestion.jsx'
import { Button } from '../Button/Button.jsx'
import { ConfirmDialog } from '../ConfirmDialog/ConfirmDialog.jsx'
import { Notice } from '../Notice/Notice.jsx'
import './AnamnesisForm.css'

const content = anamnesisContent.fill

/**
 * O formulário da ficha, para preencher e para editar (docs/design-painel-administrativo.md, 19.6): as
 * perguntas num painel só, a pergunta condicional que aparece logo abaixo da outra (com aviso falado), o
 * "(opcional)" nas não obrigatórias e o progresso das obrigatórias. As respostas vivem só neste estado (a
 * memória da página): nada vai para localStorage, sessionStorage ou cache. Enquanto a pessoa digita, a
 * sessão é renovada (no máximo a cada 5 min); sem digitação, nada é chamado.
 *
 * - `questions` e `initialAnswers`: as perguntas (já copiadas na ficha, ou do modelo) e as respostas de partida.
 * - `onSubmit(respostas)`: devolve true se salvou (a tela já foi trocada), false se falhou (a tela mostra o motivo em `failure`).
 * - `onCancel`: sai sem salvar (pede confirmação se há respostas digitadas); `onDirtyChange(bool)` diz se há.
 * - `failure`: `{ tone, text }` de uma falha do servidor, mostrada no topo.
 */
export function AnamnesisForm({ questions, initialAnswers, submitLabel, onSubmit, onCancel, onDirtyChange, failure }) {
  const online = useOnlineStatus()
  const [answers, setAnswers] = useState(initialAnswers)
  // Quantas vezes a pessoa tentou salvar: depois da primeira, as faltas aparecem (e um novo envio refaz o foco).
  const [attempts, setAttempts] = useState(0)
  const [saving, setSaving] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const [initialJson] = useState(() => JSON.stringify(initialAnswers))
  const leaving = useRef(false)
  const focusField = useRef(null)
  const formRef = useRef(null)

  useSessionRenewal()

  const attempted = attempts > 0
  const dirty = JSON.stringify(answers) !== initialJson
  const blocker = useBlocker(() => dirty && !leaving.current)
  const missing = missingRequired(questions, answers)
  const progress = requiredProgress(questions, answers)

  useEffect(() => {
    onDirtyChange?.(dirty)
  }, [dirty, onDirtyChange])

  // Depois de um envio recusado, o foco vai à primeira pergunta sem resposta.
  useEffect(() => {
    if (focusField.current === null) {
      return
    }

    const field = formRef.current?.querySelector(
      `[data-question="${focusField.current}"] input, [data-question="${focusField.current}"] textarea`,
    )
    focusField.current = null
    field?.focus()
  })

  function change(index, value) {
    const next = answers.map((answer, position) => (position === index ? value : answer))
    // Pergunta que ficou à vista por causa desta resposta: a pessoa ouve, e o foco continua onde estava.
    const appeared = questions.findIndex(
      (_, position) => !isVisible(questions, answers, position) && isVisible(questions, next, position),
    )

    setAnswers(next)
    setAnnouncement(appeared >= 0 ? content.newQuestion(questions[appeared].label) : '')
  }

  async function submit(event) {
    event.preventDefault()
    setAttempts((count) => count + 1)

    if (missing.length > 0) {
      focusField.current = missing[0]
      return
    }

    setSaving(true)
    leaving.current = true
    const saved = await onSubmit(buildAnswers(questions, answers))

    if (!saved) {
      leaving.current = false
      setSaving(false)
    }
  }

  return (
    <form ref={formRef} className="anamnesis-form" noValidate onSubmit={submit}>
      <p className="anamnesis-form__privacy">
        <Lock className="anamnesis-form__privacy-icon" aria-hidden="true" strokeWidth={1.75} />
        {anamnesisContent.privacy}
      </p>
      <p className="anamnesis-form__help">{content.requiredHelp}</p>

      {attempted && missing.length > 0 && <Notice tone="error">{content.missing(missing.length)}</Notice>}
      {failure && <Notice tone={failure.tone}>{failure.text}</Notice>}

      <ol className="anamnesis-form__panel" role="list">
        {questions.map((question, index) =>
          isVisible(questions, answers, index) ? (
            <li key={index} className="anamnesis-form__item" data-question={index}>
              <AnamnesisQuestion
                position={index + 1}
                question={question}
                answer={answers[index]}
                error={attempted && missing.includes(index) ? content.answerThis : undefined}
                onChange={(value) => change(index, value)}
              />
            </li>
          ) : null,
        )}
      </ol>

      <output className="visually-hidden">{announcement}</output>

      <div className="anamnesis-form__footer">
        <p className="anamnesis-form__progress">{content.progress(progress.done, progress.total)}</p>
        {!online && <p className="anamnesis-form__offline">{anamnesisContent.offlineFill}</p>}
        <div className="anamnesis-form__actions">
          <Button type="submit" variant="primary" busy={saving} busyLabel={content.saving} disabled={!online}>
            {submitLabel}
          </Button>
          <Button onClick={onCancel}>{content.cancel}</Button>
        </div>
      </div>

      {blocker.state === 'blocked' && (
        <ConfirmDialog
          title={content.leaveDialog.title}
          text={content.leaveDialog.text}
          confirmLabel={content.leaveDialog.confirm}
          keepLabel={content.leaveDialog.keep}
          hard
          onConfirm={() => blocker.proceed()}
          onClose={() => blocker.reset()}
        />
      )}
    </form>
  )
}
