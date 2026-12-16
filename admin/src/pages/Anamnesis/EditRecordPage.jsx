import { useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { AnamnesisForm } from '../../components/AnamnesisForm/AnamnesisForm.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { IdleGate } from '../../components/IdleGate/IdleGate.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { anamnesisContent } from '../../content/anamnesis.js'
import { anamnesisPaths } from '../../content/navigation.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { fetchRecord, updateRecord } from '../../services/anamnesisApi.js'
import { describeAnamnesisFailure } from '../../utils/anamnesisErrors.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import { dayKeyOf, formatDayMonth, formatTime } from '../../utils/clinicDate.js'
import './FillPage.css'

const content = anamnesisContent.fill

function RecordEditor({ id }) {
  const navigate = useNavigate()
  const record = useApiResource((signal) => fetchRecord(id, signal), `edit-record:${id}`)
  const [failure, setFailure] = useState(null)

  if (record.status === 'loading') {
    return (
      <div className="fill-page__loading" aria-busy="true">
        <PageHeading>{anamnesisContent.pageTitle}</PageHeading>
        <output className="visually-hidden">{anamnesisContent.record.loading}</output>
        <Skeleton size="long" />
        <Skeleton size="long" />
      </div>
    )
  }

  if (record.status === 'error') {
    return (
      <div className="fill-page__loading">
        <PageHeading>{anamnesisContent.pageTitle}</PageHeading>
        <Notice tone="error">
          {describeAnamnesisFailure(record.error, describeLoadFailure(record.error, anamnesisContent.record.loadFailed))}
        </Notice>
        <Button onClick={record.reload}>{anamnesisContent.retry}</Button>
      </div>
    )
  }

  const data = record.data

  async function save(answers) {
    setFailure(null)

    try {
      await updateRecord(data.id, { version: data.version, answers })
      navigate(anamnesisPaths.record(data.id), { state: { notice: 'updated' } })
      return true
    } catch (error) {
      setFailure({ tone: error.status === 409 ? 'warning' : 'error', text: describeAnamnesisFailure(error) })
      return false
    }
  }

  return (
    <div className="fill-page__answering">
      <PageHeading>{data.templateTitle}</PageHeading>
      <p className="fill-page__patient">
        {content.patientLine(
          data.appointment.patientName,
          data.appointment.serviceName,
          `${formatDayMonth(dayKeyOf(data.appointment.startsAt))} às ${formatTime(data.appointment.startsAt)}`,
        )}
      </p>
      <AnamnesisForm
        questions={data.questions}
        initialAnswers={data.answers}
        submitLabel={content.saveChanges}
        failure={failure}
        onSubmit={save}
        onCancel={() => navigate(-1)}
      />
    </div>
  )
}

/**
 * Editar a ficha (docs/design-painel-administrativo.md, 19.6), `anamnesis.fill`: o mesmo formulário de
 * preencher, já respondido e com as perguntas copiadas na ficha. Quem editou e quando entram na
 * auditoria do servidor. Como a ficha aberta, fecha depois de 10 min sem uso.
 */
export function EditRecordPage() {
  const { id } = useParams()

  return (
    <div className="fill-page">
      <IdleGate>
        <RecordEditor id={id} />
      </IdleGate>
    </div>
  )
}
