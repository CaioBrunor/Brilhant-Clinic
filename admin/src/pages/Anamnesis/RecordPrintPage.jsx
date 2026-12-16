import { useParams } from 'react-router'
import { AnamnesisPaper } from '../../components/AnamnesisPaper/AnamnesisPaper.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { IdleGate } from '../../components/IdleGate/IdleGate.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PrintSheet } from '../../components/PrintSheet/PrintSheet.jsx'
import { anamnesisContent } from '../../content/anamnesis.js'
import { anamnesisPaths } from '../../content/navigation.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { fetchRecord } from '../../services/anamnesisApi.js'
import { formatDate, formatDateForFile } from '../../utils/anamnesisDates.js'
import { describeAnamnesisFailure } from '../../utils/anamnesisErrors.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'

const content = anamnesisContent.print

function FilledSheet({ id }) {
  const record = useApiResource((signal) => fetchRecord(id, signal), `print-record:${id}`)

  if (record.status !== 'ready') {
    return (
      <PrintSheet documentTitle={content.pageTitleLoading} backTo={anamnesisPaths.record(id)}>
        {record.status === 'loading' ? (
          <output>{content.loading}</output>
        ) : (
          <div>
            <Notice tone="error">{describeAnamnesisFailure(record.error, describeLoadFailure(record.error, content.loadFailed))}</Notice>
            <Button onClick={record.reload}>{anamnesisContent.retry}</Button>
          </div>
        )}
      </PrintSheet>
    )
  }

  const data = record.data

  // O título do documento leva o modelo e a data, NUNCA o nome do paciente (ele fica no histórico do navegador).
  return (
    <PrintSheet documentTitle={content.pageTitleFilled(data.templateTitle, formatDateForFile(data.createdAt))}
      backTo={anamnesisPaths.record(id)}
      withHealthData
    >
      <AnamnesisPaper
        title={data.templateTitle}
        questions={data.questions}
        answers={data.answers}
        patientName={data.appointment.patientName}
        date={formatDate(data.createdAt)}
        professionalName={data.appointment.professionalName}
      />
    </PrintSheet>
  )
}

/**
 * A folha PREENCHIDA de uma ficha (docs/design-painel-administrativo.md, 19.7), `anamnesis.view`. Cada
 * abertura é uma leitura auditada no servidor. A folha sai da tela depois de 10 min sem uso.
 */
export function RecordPrintPage() {
  const { id } = useParams()

  return (
    <IdleGate>
      <FilledSheet id={id} />
    </IdleGate>
  )
}
