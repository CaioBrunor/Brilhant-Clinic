import { Printer } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { AnamnesisForm } from '../../components/AnamnesisForm/AnamnesisForm.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog.jsx'
import { IdleGate } from '../../components/IdleGate/IdleGate.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { OptionListField } from '../../components/OptionListField/OptionListField.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { TemplateStateChip } from '../../components/TemplateStateChip/TemplateStateChip.jsx'
import { anamnesisContent } from '../../content/anamnesis.js'
import { anamnesisPaths } from '../../content/navigation.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { fetchAppointment } from '../../services/appointmentsApi.js'
import { createRecord, fetchAppointmentRecords, fetchTemplate, fetchTemplates } from '../../services/anamnesisApi.js'
import { emptyAnswers } from '../../utils/anamnesisAnswers.js'
import { describeAnamnesisFailure } from '../../utils/anamnesisErrors.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import { dayKeyOf, formatDayMonth, formatTime } from '../../utils/clinicDate.js'
import './FillPage.css'

const content = anamnesisContent.fill

const patientLine = (appointment) =>
  content.patientLine(
    appointment.patient.name,
    appointment.service.name,
    `${formatDayMonth(dayKeyOf(appointment.startsAt))} às ${formatTime(appointment.startsAt)}`,
  )

function ChooseTemplate({ appointment, templates, onStart }) {
  const [chosen, setChosen] = useState(null)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState(null)

  async function start(event) {
    event.preventDefault()
    setFailure(null)

    if (chosen === null) {
      setError(content.chooseError)
      return
    }

    setBusy(true)

    try {
      onStart(await fetchTemplate(chosen))
    } catch (problem) {
      setFailure(describeAnamnesisFailure(problem))
      setBusy(false)
    }
  }

  return (
    <form className="fill-page__choose" noValidate onSubmit={start}>
      <PageHeading>{content.title}</PageHeading>
      <p className="fill-page__patient">{patientLine(appointment)}</p>

      {templates.length === 0 ? (
        <Notice tone="info">{content.noTemplates}</Notice>
      ) : (
        <>
          <OptionListField
            legend={content.chooseTemplate}
            name="template"
            options={templates.map((template) => ({
              value: template.id,
              label: (
                <span className="fill-page__option">
                  <span className="fill-page__option-title">{template.title}</span>
                  <span className="fill-page__option-meta">{anamnesisContent.questionCount(template.questionCount ?? 0)}</span>
                  {template.builtin && template.provisional && <TemplateStateChip state="provisional" />}
                </span>
              ),
            }))}
            value={chosen}
            error={error}
            onChange={(value) => {
              setChosen(value)
              setError(null)
            }}
          />
          {failure && <Notice tone="error">{failure}</Notice>}
          <div className="fill-page__actions">
            <Button type="submit" variant="primary" busy={busy} busyLabel={content.start}>
              {content.start}
            </Button>
            {chosen !== null && (
              <Button variant="ghost" icon={Printer} to={anamnesisPaths.printTemplate(chosen)}>
                {content.printBlank}
              </Button>
            )}
          </div>
        </>
      )}
    </form>
  )
}

function Answering({ appointment, template, onChangeTemplate }) {
  const navigate = useNavigate()
  const [failure, setFailure] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [confirmingChange, setConfirmingChange] = useState(false)

  async function save(answers) {
    setFailure(null)

    try {
      const record = await createRecord({
        appointmentId: appointment.id,
        templateId: template.id,
        templateVersion: template.version,
        answers,
      })
      navigate(anamnesisPaths.record(record.id), { state: { notice: 'saved' } })
      return true
    } catch (error) {
      if (error.code === 'ANAMNESIS_EXISTS') {
        // Duas pessoas criaram a mesma ficha: abre a que existe.
        try {
          const { records } = await fetchAppointmentRecords(appointment.id)
          const existing = records.find((record) => record.templateId === template.id)

          if (existing) {
            navigate(anamnesisPaths.record(existing.id), { replace: true })
            return true
          }
        } catch {
          // Sem a lista, a mensagem abaixo orienta a abrir a ficha pela consulta.
        }
      }

      setFailure({ tone: error.status === 409 ? 'warning' : 'error', text: describeAnamnesisFailure(error) })
      return false
    }
  }

  return (
    <div className="fill-page__answering">
      <PageHeading>{template.title}</PageHeading>
      <p className="fill-page__patient">{patientLine(appointment)}</p>
      <Button variant="ghost" onClick={() => (dirty ? setConfirmingChange(true) : onChangeTemplate())}>
        {content.changeTemplate}
      </Button>

      <AnamnesisForm
        questions={template.questions}
        initialAnswers={emptyAnswers(template.questions)}
        submitLabel={content.save}
        failure={failure}
        onSubmit={save}
        onCancel={() => navigate(-1)}
        onDirtyChange={setDirty}
      />

      {confirmingChange && (
        <ConfirmDialog
          title={content.changeDialog.title}
          text={content.changeDialog.text}
          confirmLabel={content.changeDialog.confirm}
          keepLabel={content.changeDialog.keep}
          hard
          onConfirm={onChangeTemplate}
          onClose={() => setConfirmingChange(false)}
        />
      )}
    </div>
  )
}

function FillFlow({ appointmentId }) {
  const data = useApiResource(
    (signal) =>
      Promise.all([fetchAppointment(appointmentId, signal), fetchTemplates(signal)]).then(([appointment, templates]) => ({
        appointment,
        templates: templates.filter((template) => template.active),
      })),
    `fill:${appointmentId}`,
  )
  const [template, setTemplate] = useState(null)

  if (data.status === 'loading') {
    return (
      <div className="fill-page__loading" aria-busy="true">
        <PageHeading>{content.title}</PageHeading>
        <output className="visually-hidden">{content.loadingTemplates}</output>
        <Skeleton size="long" />
        <Skeleton size="long" />
      </div>
    )
  }

  if (data.status === 'error') {
    return (
      <div className="fill-page__loading">
        <PageHeading>{content.title}</PageHeading>
        <Notice tone="error">{describeAnamnesisFailure(data.error, describeLoadFailure(data.error, content.loadFailed))}</Notice>
        <Button onClick={data.reload}>{anamnesisContent.retry}</Button>
      </div>
    )
  }

  const { appointment, templates } = data.data

  return template ? (
    <Answering key={template.id} appointment={appointment} template={template} onChangeTemplate={() => setTemplate(null)} />
  ) : (
    <ChooseTemplate appointment={appointment} templates={templates} onStart={setTemplate} />
  )
}

/**
 * Preencher a ficha (docs/design-painel-administrativo.md, 19.6), a partir da folha da consulta
 * (`/anamneses/ficha/nova?consulta=<id>`): primeiro a escolha do modelo em uso, depois as perguntas. As
 * respostas ficam só na memória da página e a tela fecha depois de 10 min sem uso (`IdleGate`).
 */
export function FillPage() {
  const [params] = useSearchParams()
  const appointmentId = params.get('consulta')

  return (
    <div className="fill-page">
      {appointmentId ? (
        <IdleGate>
          <FillFlow appointmentId={appointmentId} />
        </IdleGate>
      ) : (
        <>
          <PageHeading>{content.title}</PageHeading>
          <Notice tone="error">{content.appointmentFailed}</Notice>
        </>
      )}
    </div>
  )
}

