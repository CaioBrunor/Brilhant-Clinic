import { useParams } from 'react-router'
import { AnamnesisPaper } from '../../components/AnamnesisPaper/AnamnesisPaper.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { IdleGate } from '../../components/IdleGate/IdleGate.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PrintSheet } from '../../components/PrintSheet/PrintSheet.jsx'
import { anamnesisContent } from '../../content/anamnesis.js'
import { routes } from '../../content/navigation.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { fetchTemplate } from '../../services/anamnesisApi.js'
import { describeAnamnesisFailure } from '../../utils/anamnesisErrors.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'

const content = anamnesisContent.print

function BlankSheet({ id }) {
  const template = useApiResource((signal) => fetchTemplate(id, signal), `print-template:${id}`)

  if (template.status !== 'ready') {
    return (
      <PrintSheet documentTitle={content.pageTitleLoading} backTo={routes.anamnesis}>
        {template.status === 'loading' ? (
          <output>{content.loading}</output>
        ) : (
          <div>
            <Notice tone="error">
              {describeAnamnesisFailure(template.error, describeLoadFailure(template.error, content.loadFailed))}
            </Notice>
            <Button onClick={template.reload}>{anamnesisContent.retry}</Button>
          </div>
        )}
      </PrintSheet>
    )
  }

  return (
    <PrintSheet documentTitle={content.pageTitleBlank(template.data.title)} backTo={routes.anamnesis}>
      <AnamnesisPaper title={template.data.title} questions={template.data.questions} />
    </PrintSheet>
  )
}

/**
 * A folha em BRANCO de um modelo, para imprimir (docs/design-painel-administrativo.md, 19.7), `anamnesis.view`.
 * Sem dado de paciente: o papel em branco tem linhas para escrever o nome e a data.
 */
export function TemplatePrintPage() {
  const { id } = useParams()

  return (
    <IdleGate>
      <BlankSheet id={id} />
    </IdleGate>
  )
}
