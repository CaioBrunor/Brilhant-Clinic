import { ArrowLeft, Copy, Plus, Printer } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useBlocker, useLocation, useNavigate, useParams } from 'react-router'
import { Button } from '../../components/Button/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { QuestionBlock } from '../../components/QuestionBlock/QuestionBlock.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { TextField } from '../../components/TextField/TextField.jsx'
import { anamnesisContent } from '../../content/anamnesis.js'
import { anamnesisPaths, routes } from '../../content/navigation.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { createTemplate, fetchTemplate, updateTemplate } from '../../services/anamnesisApi.js'
import { describeAnamnesisFailure } from '../../utils/anamnesisErrors.js'
import {
  changeType,
  draftFromTemplate,
  duplicatePayload,
  losesOptions,
  MAX_TITLE,
  moveQuestion,
  newQuestion,
  payloadFromDraft,
  removeOption,
  removeQuestion,
  resetBrokenConditions,
  validateDraft,
} from '../../utils/anamnesisTemplate.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import './TemplateEditorPage.css'

const content = anamnesisContent.editor

// Depois de reordenar, apagar ou adicionar o foco volta ao botão ou campo que a pessoa usava (`data-focus` e
// `data-field`); "first-error" leva ao primeiro campo com erro.
function useFocusRequest() {
  const request = useRef(null)

  useEffect(() => {
    const target = request.current

    if (!target) {
      return
    }

    request.current = null
    const element =
      target === 'first-error'
        ? document.querySelector('.template-editor [aria-invalid="true"]')
        : document.querySelector(`[data-focus="${target}"], [data-field="${target}"]`)
    element?.focus()
  })

  return (target) => {
    request.current = target
  }
}

function Backlink() {
  return (
    <Button variant="ghost" icon={ArrowLeft} to={routes.anamnesis}>
      {content.back}
    </Button>
  )
}

function ReadOnlyTemplate({ template }) {
  const navigate = useNavigate()
  const online = useOnlineStatus()
  const [failure, setFailure] = useState(null)
  const [busy, setBusy] = useState(false)
  const [expanded, setExpanded] = useState(() => new Set(template.questions.map((_, index) => index)))

  async function duplicate() {
    setBusy(true)
    setFailure(null)

    try {
      const created = await createTemplate(duplicatePayload(template))
      navigate(anamnesisPaths.template(created.id), { state: { notice: 'copied' } })
    } catch (error) {
      setFailure(describeAnamnesisFailure(error))
      setBusy(false)
    }
  }

  const toggle = (index) =>
    setExpanded((current) => {
      const next = new Set(current)
      return next.delete(index) ? next : next.add(index)
    })

  return (
    <div className="template-editor">
      <Backlink />
      <PageHeading>{template.title}</PageHeading>
      <Notice tone="info">{content.builtinNotice}</Notice>
      {failure && <Notice tone="error">{failure}</Notice>}
      <div className="template-editor__actions">
        <Button variant="primary" icon={Copy} busy={busy} busyLabel={content.saving} disabled={!online} onClick={duplicate}>
          {content.duplicateToEdit}
        </Button>
        <Button to={anamnesisPaths.printTemplate(template.id)} icon={Printer}>
          {content.printBlank}
        </Button>
      </div>
      <section aria-labelledby="template-questions">
        <h2 id="template-questions">{content.questions(template.questions.length)}</h2>
        <ol className="template-editor__list" role="list">
          {template.questions.map((question, index) => (
            <QuestionBlock
              key={`${index}:${question.label}`}
              question={question}
              position={index + 1}
              total={template.questions.length}
              expanded={expanded.has(index)}
              previous={template.questions[index - 1]}
              readOnly
              onToggle={() => toggle(index)}
            />
          ))}
        </ol>
      </section>
    </div>
  )
}

function EditorForm({ template, onReload }) {
  const navigate = useNavigate()
  const location = useLocation()
  const online = useOnlineStatus()
  const [title, setTitle] = useState(template?.title ?? '')
  const [questions, setQuestions] = useState(() => (template ? draftFromTemplate(template) : []))
  const [expanded, setExpanded] = useState(() => new Set())
  const [errors, setErrors] = useState(null)
  const [announcement, setAnnouncement] = useState('')
  const [pendingType, setPendingType] = useState(null)
  const [pendingRemove, setPendingRemove] = useState(null)
  const [saving, setSaving] = useState(false)
  const [failure, setFailure] = useState(null)
  const [notice, setNotice] = useState(() => (location.state?.notice === 'copied' ? anamnesisContent.list.copyCreated : null))
  const [initialJson] = useState(() => JSON.stringify(payloadFromDraft(title, questions)))
  const leaving = useRef(false)
  const focusOn = useFocusRequest()

  const dirty = JSON.stringify(payloadFromDraft(title, questions)) !== initialJson
  const blocker = useBlocker(() => dirty && !leaving.current)

  const setOpen = (uid, open) =>
    setExpanded((current) => {
      const next = new Set(current)
      if (open) {
        next.add(uid)
      } else {
        next.delete(uid)
      }
      return next
    })

  // Quando uma condição deixou de caber, a pergunta volta a "Sempre" e a pessoa ouve qual foi.
  function applyList(next, reset) {
    setQuestions(next)

    return reset.length > 0 ? reset.map((position) => content.announce.conditionReset(position + 1)).join(' ') : ''
  }

  function add() {
    const created = newQuestion()
    setQuestions((current) => [...current, created])
    setOpen(created.uid, true)
    setAnnouncement(content.announce.added(questions.length + 1))
    focusOn(`${created.uid}:label`)
  }

  function move(index, delta) {
    const { questions: next, reset } = moveQuestion(questions, index, delta)
    const resetNote = applyList(next, reset)
    setAnnouncement(`${content.announce.moved(index + delta + 1, questions.length)} ${resetNote}`.trim())
    focusOn(`${questions[index].uid}:${delta < 0 ? 'up' : 'down'}`)
  }

  function confirmRemove() {
    const index = pendingRemove
    const { questions: next, reset } = removeQuestion(questions, index)
    const resetNote = applyList(next, reset)
    setPendingRemove(null)
    setAnnouncement(`${content.announce.removed(next.length)} ${resetNote}`.trim())
    const neighbour = next[index] ?? next[index - 1]
    focusOn(neighbour ? `${neighbour.uid}:toggle` : 'add-question')
  }

  const update = (index, patch) =>
    setQuestions((current) => current.map((question, position) => (position === index ? { ...question, ...patch } : question)))

  function applyType(index, type) {
    const changed = questions.map((question, position) => (position === index ? changeType(question, type) : question))
    const { questions: next, reset } = resetBrokenConditions(changed)
    setAnnouncement(applyList(next, reset))
  }

  function requestType(index, type) {
    if (type === questions[index].type) {
      return
    }

    if (losesOptions(questions[index], type)) {
      setPendingType({ index, type })
    } else {
      applyType(index, type)
    }
  }

  function dropOption(index, optionIndex) {
    const { questions: next, reset } = removeOption(questions, index, optionIndex)
    const target = next[index].options[optionIndex] ?? next[index].options[optionIndex - 1]
    setAnnouncement(applyList(next, reset))
    focusOn(target ? `${target.uid}:option` : `${next[index].uid}:addOption`)
  }

  async function save(event) {
    event.preventDefault()
    setFailure(null)
    setNotice(null)
    const result = validateDraft(title, questions)

    if (result.count > 0) {
      setErrors(result)
      // Um bloco recolhido nunca esconde um erro.
      setExpanded((current) => {
        const next = new Set(current)
        questions.forEach((question, index) => {
          const found = result.questions[index]

          if (found.label || found.detailLabel || found.optionList || found.options.some(Boolean)) {
            next.add(question.uid)
          }
        })
        return next
      })
      focusOn('first-error')
      return
    }

    setErrors(null)
    setSaving(true)

    try {
      const body = payloadFromDraft(title, questions)

      if (template) {
        await updateTemplate(template.id, { ...body, version: template.version })
      } else {
        await createTemplate(body)
      }

      leaving.current = true
      navigate(routes.anamnesis, { state: { notice: 'saved' } })
    } catch (error) {
      if (error.status === 404) {
        leaving.current = true
        navigate(routes.anamnesis, { state: { notice: 'gone' } })
        return
      }

      setFailure({ text: describeAnamnesisFailure(error), conflict: error.code === 'ANAMNESIS_TEMPLATE_CHANGED' })
      setSaving(false)
    }
  }

  return (
    <form className="template-editor" noValidate onSubmit={save}>
      <Backlink />
      <PageHeading>{template ? content.editTitle : content.newTitle}</PageHeading>

      {notice && (
        <Notice tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Notice>
      )}
      {template && <Notice tone="info">{content.changesNotice}</Notice>}
      {errors && errors.count > 0 && <Notice tone="error">{content.fixErrors(errors.count)}</Notice>}
      {failure && (
        <Notice tone="error">
          {failure.text}
          {failure.conflict && (
            <>
              {' '}
              <Button variant="ghost" onClick={onReload}>
                {content.reload}
              </Button>
            </>
          )}
        </Notice>
      )}

      <TextField
        label={content.titleLabel}
        hint={`${content.titleHint} ${content.titleWarning}`}
        maxLength={MAX_TITLE}
        autoComplete="off"
        spellCheck={false}
        error={errors?.title}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
      />

      <section className="template-editor__questions" aria-labelledby="template-questions">
        <h2 id="template-questions">{content.questions(questions.length)}</h2>
        {errors?.list && <p className="template-editor__error">{errors.list}</p>}
        <ol className="template-editor__list" role="list">
          {questions.map((question, index) => (
            <QuestionBlock
              key={question.uid}
              question={question}
              position={index + 1}
              total={questions.length}
              expanded={expanded.has(question.uid)}
              errors={errors?.questions[index]}
              siblings={questions}
              onToggle={() => setOpen(question.uid, !expanded.has(question.uid))}
              onChange={(patch) => update(index, patch)}
              onMove={(delta) => move(index, delta)}
              onRemove={() => setPendingRemove(index)}
              onChangeType={(type) => requestType(index, type)}
              onRemoveOption={(optionIndex) => dropOption(index, optionIndex)}
            />
          ))}
        </ol>
        <Button icon={Plus} data-focus="add-question" disabled={questions.length >= 40} onClick={add}>
          {content.addQuestion}
        </Button>
      </section>

      <output className="visually-hidden">{announcement}</output>

      {!online && <p className="template-editor__offline">{anamnesisContent.offlineSave}</p>}
      <div className="template-editor__actions">
        <Button type="submit" variant="primary" busy={saving} busyLabel={content.saving} disabled={!online}>
          {content.save}
        </Button>
        <Button to={routes.anamnesis}>{content.cancel}</Button>
      </div>

      {pendingType && (
        <ConfirmDialog
          title={content.changeTypeDialog.title}
          text={content.changeTypeDialog.text}
          confirmLabel={content.changeTypeDialog.confirm}
          keepLabel={content.changeTypeDialog.keep}
          hard
          onConfirm={() => {
            applyType(pendingType.index, pendingType.type)
            setPendingType(null)
          }}
          onClose={() => setPendingType(null)}
        />
      )}

      {pendingRemove !== null && (
        <ConfirmDialog
          title={content.removeDialog.title(pendingRemove + 1)}
          text={content.removeDialog.text}
          confirmLabel={content.removeDialog.confirm}
          keepLabel={content.removeDialog.keep}
          hard
          onConfirm={confirmRemove}
          onClose={() => setPendingRemove(null)}
        />
      )}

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

function ExistingTemplate({ id }) {
  const navigate = useNavigate()
  const resource = useApiResource((signal) => fetchTemplate(id, signal), `template:${id}`)

  useEffect(() => {
    if (resource.status === 'error' && resource.error.status === 404) {
      navigate(routes.anamnesis, { replace: true, state: { notice: 'gone' } })
    }
  }, [resource.status, resource.error, navigate])

  if (resource.status === 'loading') {
    return (
      <div className="template-editor" aria-busy="true">
        <PageHeading>{content.editTitle}</PageHeading>
        <output className="visually-hidden">{content.loading}</output>
        {[0, 1, 2].map((item) => (
          <div key={item} className="template-editor__skeleton" aria-hidden="true">
            <Skeleton size="long" />
            <Skeleton size="short" />
          </div>
        ))}
      </div>
    )
  }

  if (resource.status === 'error') {
    return (
      <div className="template-editor">
        <Backlink />
        <PageHeading>{content.editTitle}</PageHeading>
        <Notice tone="error">{describeAnamnesisFailure(resource.error, describeLoadFailure(resource.error, content.loadFailed))}</Notice>
        <Button onClick={resource.reload}>{anamnesisContent.retry}</Button>
      </div>
    )
  }

  return resource.data.builtin ? (
    <ReadOnlyTemplate template={resource.data} />
  ) : (
    <EditorForm key={`${resource.data.id}:${resource.data.version}`} template={resource.data} onReload={resource.reload} />
  )
}

/**
 * Editor de modelo (docs/design-painel-administrativo.md, 19.5), página inteira: um modelo tem até 40 perguntas.
 * Novo (`/anamneses/modelos/novo`), editar um próprio ou ver um pronto (só leitura, com "Duplicar para editar").
 */
export function TemplateEditorPage() {
  const { id } = useParams()

  return id ? <ExistingTemplate id={id} /> : <EditorForm template={null} />
}
