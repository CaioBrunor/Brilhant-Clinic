import { Lock, Pencil, Printer } from 'lucide-react'
import { useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router'
import { AnamnesisAnswers } from '../../components/AnamnesisAnswers/AnamnesisAnswers.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { IdleGate } from '../../components/IdleGate/IdleGate.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { anamnesisContent } from '../../content/anamnesis.js'
import { anamnesisPaths } from '../../content/navigation.js'
import { useStaffAuth } from '../../contexts/useStaffAuth.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { fetchRecord } from '../../services/anamnesisApi.js'
import { formatDate } from '../../utils/anamnesisDates.js'
import { describeAnamnesisFailure } from '../../utils/anamnesisErrors.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import { hasPermission } from '../../utils/permissions.js'
import './ViewPage.css'

const content = anamnesisContent.record
const ARRIVAL = { saved: anamnesisContent.fill.saved, updated: anamnesisContent.fill.updated }

function RecordView({ id }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { permissions } = useStaffAuth()
  const record = useApiResource((signal) => fetchRecord(id, signal), `record:${id}`)
  const [notice, setNotice] = useState(ARRIVAL[location.state?.notice] ?? null)

  if (record.status === 'loading') {
    return (
      <div className="view-page__state" aria-busy="true">
        <PageHeading>{anamnesisContent.pageTitle}</PageHeading>
        <output className="visually-hidden">{content.loading}</output>
        <Skeleton size="long" />
        <Skeleton size="long" />
        <Skeleton />
      </div>
    )
  }

  if (record.status === 'error') {
    const message =
      record.error.status === 404
        ? content.notFound
        : record.error.status === 403 && record.error.code !== 'FORBIDDEN_ORIGIN'
          ? content.outsideWindow
          : describeAnamnesisFailure(record.error, describeLoadFailure(record.error, content.loadFailed))

    return (
      <div className="view-page__state">
        <PageHeading>{anamnesisContent.pageTitle}</PageHeading>
        <Notice tone="error">{message}</Notice>
        <Button onClick={() => navigate(-1)}>{content.back}</Button>
        {record.error.status !== 404 && <Button onClick={record.reload}>{anamnesisContent.retry}</Button>}
      </div>
    )
  }

  const data = record.data

  return (
    <div className="view-page__record">
      <PageHeading>{content.title(data.templateTitle)}</PageHeading>
      <p className="view-page__meta">
        {content.meta(data.appointment.patientName, formatDate(data.createdAt), data.createdBy?.name)}
      </p>
      {data.editedAt && <p className="view-page__meta">{content.edited(formatDate(data.editedAt), data.editedBy?.name)}</p>}
      <p className="view-page__privacy">
        <Lock className="view-page__privacy-icon" aria-hidden="true" strokeWidth={1.75} />
        {anamnesisContent.privacy}
      </p>

      {notice && (
        <Notice tone="success" onClose={() => setNotice(null)}>
          {notice}
        </Notice>
      )}

      <div className="view-page__panel">
        <AnamnesisAnswers questions={data.questions} answers={data.answers} />
      </div>

      <div className="view-page__actions">
        <Button icon={Printer} to={anamnesisPaths.printRecord(data.id)}>
          {content.print}
        </Button>
        {hasPermission(permissions, 'anamnesis.fill') && (
          <Button icon={Pencil} to={anamnesisPaths.editRecord(data.id)}>
            {content.edit}
          </Button>
        )}
        <Button variant="ghost" onClick={() => navigate(-1)}>
          {content.back}
        </Button>
      </div>
    </div>
  )
}

/**
 * Ver a ficha (docs/design-painel-administrativo.md, 19.6), `anamnesis.view`: pergunta e resposta como texto,
 * "Imprimir" e, com `anamnesis.fill`, "Editar". Cada abertura é uma leitura auditada no servidor. A ficha sai
 * da tela depois de 10 min sem uso (`IdleGate`); abrir de novo é uma leitura nova.
 */
export function ViewPage() {
  const { id } = useParams()

  return (
    <div className="view-page">
      <IdleGate>
        <RecordView id={id} />
      </IdleGate>
    </div>
  )
}
