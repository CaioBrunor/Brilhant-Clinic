import { ClipboardList, Plus } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router'
import { Button } from '../../components/Button/Button.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { TemplateCard } from '../../components/TemplateCard/TemplateCard.jsx'
import { anamnesisContent } from '../../content/anamnesis.js'
import { anamnesisPaths } from '../../content/navigation.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { createTemplate, fetchTemplate, fetchTemplates, reviewTemplate, setTemplateActive } from '../../services/anamnesisApi.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import { describeAnamnesisFailure } from '../../utils/anamnesisErrors.js'
import { duplicatePayload } from '../../utils/anamnesisTemplate.js'
import './AnamnesisPage.css'

const content = anamnesisContent
const ARRIVAL_NOTICES = {
  saved: { tone: 'success', text: content.list.saved },
  gone: { tone: 'warning', text: content.list.gone },
}

function Skeletons() {
  return (
    <div className="anamnesis-page__skeletons card-grid card-grid--even" aria-busy="true">
      <output className="visually-hidden">{content.list.loading}</output>
      {[0, 1].map((item) => (
        <div key={item} className="anamnesis-page__skeleton" aria-hidden="true">
          <Skeleton size="long" />
          <Skeleton size="short" />
          <Skeleton />
        </div>
      ))}
    </div>
  )
}

/**
 * Anamneses (docs/design-painel-administrativo.md, 19.5), só da proprietária (`anamnesis.templates`):
 * os modelos prontos (rascunhos até serem revisados) e os próprios. Dali se duplica, oculta ou desativa,
 * marca "Revisei" e se imprime em branco. A recepção usa a anamnese pela folha da consulta, não por aqui.
 */
export function AnamnesisPage() {
  const online = useOnlineStatus()
  const navigate = useNavigate()
  const location = useLocation()
  const templates = useApiResource((signal) => fetchTemplates(signal), 'templates')
  const [notice, setNotice] = useState(() => ARRIVAL_NOTICES[location.state?.notice] ?? null)
  const [busyId, setBusyId] = useState(null)

  async function run(template, action, done) {
    setBusyId(template.id)
    setNotice(null)

    try {
      await action()
      done?.()
      templates.reload()
    } catch (error) {
      setNotice({ tone: 'error', text: describeAnamnesisFailure(error) })
    } finally {
      setBusyId(null)
    }
  }

  const duplicate = (template) =>
    run(
      template,
      async () => {
        const source = await fetchTemplate(template.id)
        const created = await createTemplate(duplicatePayload(source))
        navigate(anamnesisPaths.template(created.id), { state: { notice: 'copied' } })
      },
      null,
    )

  const toggle = (template) =>
    run(
      template,
      () => setTemplateActive(template.id, !template.active),
      () =>
        setNotice({
          tone: 'success',
          text: template.active ? content.list.nowHidden(template.title) : content.list.nowActive(template.title),
        }),
    )

  const review = (template) =>
    run(
      template,
      () => reviewTemplate(template.id),
      () => setNotice({ tone: 'success', text: content.list.reviewed(template.title) }),
    )

  const all = templates.data ?? []
  const builtin = all.filter((template) => template.builtin)
  const custom = all.filter((template) => !template.builtin)

  const card = (template) => (
    <TemplateCard
      key={template.id}
      template={template}
      busy={busyId === template.id}
      offline={!online}
      onDuplicate={duplicate}
      onToggle={toggle}
      onReview={review}
    />
  )

  return (
    <div className="anamnesis-page">
      <div className="anamnesis-page__header">
        <PageHeading>{content.pageTitle}</PageHeading>
        <Button variant="primary" icon={Plus} to={anamnesisPaths.newTemplate}>
          {content.list.newTemplate}
        </Button>
      </div>

      {notice && (
        <Notice tone={notice.tone} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      {templates.status === 'loading' && <Skeletons />}

      {templates.status === 'error' && (
        <div className="anamnesis-page__error">
          <Notice tone="error">{describeAnamnesisFailure(templates.error, describeLoadFailure(templates.error, content.list.loadFailed))}</Notice>
          <Button onClick={templates.reload}>{content.retry}</Button>
        </div>
      )}

      {templates.status === 'ready' && (
        <>
          <section className="anamnesis-page__section" aria-labelledby="anamnesis-builtin" aria-busy={templates.refreshing || undefined}>
            <h2 id="anamnesis-builtin">{content.list.builtinTitle(builtin.length)}</h2>
            <Notice tone="warning">{content.list.builtinWarning}</Notice>
            <ul className="card-grid card-grid--even" role="list">
              {builtin.map(card)}
            </ul>
          </section>

          <section className="anamnesis-page__section" aria-labelledby="anamnesis-custom" aria-busy={templates.refreshing || undefined}>
            <h2 id="anamnesis-custom">{content.list.customTitle(custom.length)}</h2>
            {custom.length === 0 ? (
              <div className="anamnesis-page__empty">
                <ClipboardList className="anamnesis-page__empty-icon" aria-hidden="true" strokeWidth={1.5} />
                <p className="anamnesis-page__empty-title">{content.list.emptyTitle}</p>
                <p>{content.list.emptyText}</p>
                <Button to={anamnesisPaths.newTemplate}>{content.list.newTemplate}</Button>
              </div>
            ) : (
              <ul className="card-grid card-grid--even" role="list">
                {custom.map(card)}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
