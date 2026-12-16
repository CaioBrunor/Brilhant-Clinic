import { ScrollText } from 'lucide-react'
import { useState } from 'react'
import { AuditFilter } from '../../components/AuditFilter/AuditFilter.jsx'
import { AuditList } from '../../components/AuditList/AuditList.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { auditContent } from '../../content/audit.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { fetchAudit } from '../../services/auditApi.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import { addDays, todayInClinic } from '../../utils/clinicDate.js'
import './AuditPage.css'

const content = auditContent
// O período padrão: os últimos 7 dias, hoje inclusive.
const DEFAULT_DAYS = 7

const defaultPeriod = () => {
  const today = todayInClinic()

  return { from: addDays(today, -(DEFAULT_DAYS - 1)), to: today }
}

/**
 * Auditoria (docs/design-painel-administrativo.md, 7.13), só da proprietária: as ações da equipe e do
 * sistema por período (padrão: últimos 7 dias), 50 por página, com "Carregar mais". Só leitura.
 */
export function AuditPage() {
  const [period, setPeriod] = useState(defaultPeriod)
  const audit = useApiResource((signal) => fetchAudit(period, signal), `${period.from}:${period.to}`)
  const [more, setMore] = useState({ base: null, pages: [], nextCursor: null, loading: false, failed: false })

  // As páginas extras só valem para a primeira página a que se somam (identidade do objeto).
  const extra =
    audit.data && more.base === audit.data
      ? more
      : { pages: [], nextCursor: audit.data?.nextCursor ?? null, loading: false, failed: false }
  const events = [...(audit.data?.events ?? []), ...extra.pages.flatMap((page) => page.events)]

  async function loadMore() {
    const base = audit.data
    setMore({ ...extra, base, loading: true, failed: false })

    try {
      const page = await fetchAudit({ ...period, cursor: extra.nextCursor })
      setMore((current) => ({
        base,
        pages: [...(current.base === base ? current.pages : []), page],
        nextCursor: page.nextCursor,
        loading: false,
        failed: false,
      }))
    } catch {
      setMore((current) => ({ ...current, base, loading: false, failed: true }))
    }
  }

  return (
    <div className="audit-page">
      <PageHeading>{content.pageTitle}</PageHeading>

      <AuditFilter period={period} onFilter={setPeriod} />

      {audit.status === 'loading' && (
        <div className="audit-page__skeletons">
          <output className="visually-hidden">{content.loading}</output>
          {[0, 1, 2, 3, 4].map((index) => (
            <div key={index} className="audit-page__skeleton" aria-hidden="true">
              <Skeleton size="long" />
              <Skeleton size="short" />
            </div>
          ))}
        </div>
      )}

      {audit.status === 'error' && (
        <div className="audit-page__error">
          <Notice tone="error">{describeLoadFailure(audit.error, audit.error.status === 422 ? content.invalidPeriod : content.loadFailed)}</Notice>
          <Button onClick={audit.reload}>{content.retry}</Button>
        </div>
      )}

      {audit.status === 'ready' && events.length === 0 && (
        <div className="audit-page__empty">
          <ScrollText className="audit-page__empty-icon" aria-hidden="true" strokeWidth={1.5} />
          <p>{content.empty}</p>
        </div>
      )}

      {audit.status === 'ready' && events.length > 0 && <AuditList events={events} />}

      {audit.status === 'ready' && extra.nextCursor && (
        <div className="audit-page__more">
          {extra.failed && <Notice tone="error">{content.loadMoreFailed}</Notice>}
          <Button busy={extra.loading} busyLabel={content.loadingMore} onClick={loadMore}>
            {content.loadMore}
          </Button>
        </div>
      )}
    </div>
  )
}
