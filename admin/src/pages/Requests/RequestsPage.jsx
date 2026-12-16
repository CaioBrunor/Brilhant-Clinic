import { Check } from 'lucide-react'
import { useId, useState } from 'react'
import { Button } from '../../components/Button/Button.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { RequestCard } from '../../components/RequestCard/RequestCard.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { StockAlertsNotice } from '../../components/StockAlertsNotice/StockAlertsNotice.jsx'
import { requestsContent } from '../../content/agenda.js'
import { usePendingCount } from '../../contexts/usePendingCount.js'
import { useStaffAuth } from '../../contexts/useStaffAuth.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { useRescueFocus } from '../../hooks/useRescueFocus.js'
import { fetchPending } from '../../services/appointmentsApi.js'
import { describeLoadFailure } from '../../utils/apiErrors.js'
import { resolveAction } from '../../utils/appointmentActions.js'
import './RequestsPage.css'

const content = requestsContent
const GROUPS = ['requested', 'pendingApproval', 'awaitingOutcome']

const pickByRole = (value, role) => (typeof value === 'string' ? value : value[role])

function GroupSkeleton() {
  return (
    <ul className="requests-page__grid card-grid card-grid--even" role="list" aria-hidden="true">
      {[0, 1, 2].map((item) => (
        <li key={item} className="requests-page__skeleton">
          <Skeleton size="short" />
          <Skeleton size="long" />
          <Skeleton />
        </li>
      ))}
    </ul>
  )
}

function RequestGroup({ id, staffRole, items, loading, refreshing, onDone, onConflict }) {
  const headingId = useId()
  const text = content.groups[id]
  const title = pickByRole(text.title, staffRole)

  return (
    <section className="requests-page__group" aria-labelledby={headingId} aria-busy={refreshing || undefined}>
      <h2 id={headingId}>{loading ? title : `${title} (${items.length})`}</h2>

      {loading && <GroupSkeleton />}

      {!loading && items.length === 0 && (
        <p className="requests-page__empty">
          <Check className="requests-page__empty-icon" aria-hidden="true" strokeWidth={1.75} />
          {pickByRole(text.empty, staffRole)}
        </p>
      )}

      {!loading && items.length > 0 && (
        <ul className="requests-page__grid card-grid card-grid--even" role="list">
          {items.map((appointment) => (
            <li key={appointment.id}>
              <RequestCard
                group={id}
                appointment={appointment}
                staffRole={staffRole}
                onDone={onDone}
                onConflict={onConflict}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/**
 * Pedidos (docs/design-painel-administrativo.md, 7.5): três grupos de consultas que esperam uma
 * decisão. Pedidos do site (confirmar ou recusar), registros por fora aguardando a proprietária
 * (aprovar ou reprovar; a recepção só retira o próprio) e consultas que terminaram sem resultado
 * (compareceu ou faltou). Depois de agir, o cartão sai do grupo e um aviso de resultado fica no
 * topo até ser fechado. Sem valor em dinheiro.
 */
export function RequestsPage() {
  const { staff } = useStaffAuth()
  const { refresh: refreshPending } = usePendingCount()
  const first = useApiResource((signal) => fetchPending({}, signal), 'pending')
  // Depois de agir, o cartão sai (ou a lista recarrega): se o foco se perdeu, vai ao título da tela.
  const rescueFocus = useRescueFocus(!first.refreshing)
  const [notice, setNotice] = useState(null)
  const [handled, setHandled] = useState(() => new Set())
  const [more, setMore] = useState({ base: null, pages: [], nextCursor: null, loading: false, failed: false })

  // As páginas extras só valem para a primeira página a que se somam (identidade do objeto).
  const extra =
    first.data && more.base === first.data
      ? more
      : { pages: [], nextCursor: first.data?.nextCursor ?? null, loading: false, failed: false }

  const itemsOf = (group) =>
    [...(first.data?.[group] ?? []), ...extra.pages.flatMap((page) => page[group])].filter(
      (appointment) => !handled.has(appointment.id),
    )

  async function loadMore() {
    const base = first.data
    setMore({ ...extra, base, loading: true, failed: false })

    try {
      const page = await fetchPending({ cursor: extra.nextCursor })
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

  function onDone(appointment, action) {
    setHandled((current) => new Set(current).add(appointment.id))
    // `stockAlerts`: os produtos que acabaram com a consulta (só quando a ação a concluiu).
    setNotice({
      tone: 'success',
      text: resolveAction(action, staff.role).done(appointment.patient.name),
      stockAlerts: appointment.stockAlerts,
    })
    refreshPending()
    rescueFocus()
  }

  function onConflict() {
    setNotice({ tone: 'warning', text: content.conflict })
    first.reload()
    refreshPending()
    rescueFocus()
  }

  const loading = first.status === 'loading'

  return (
    <div className="requests-page">
      <PageHeading>{content.pageTitle}</PageHeading>

      {notice && (
        <Notice tone={notice.tone} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      {notice?.stockAlerts?.length > 0 && <StockAlertsNotice alerts={notice.stockAlerts} />}

      {loading && <output className="visually-hidden">{content.loading}</output>}

      {first.status === 'error' ? (
        <div className="requests-page__error">
          <Notice tone="error">{describeLoadFailure(first.error, content.loadFailed)}</Notice>
          <Button onClick={first.reload}>{content.retry}</Button>
        </div>
      ) : (
        GROUPS.map((group) => (
          <RequestGroup
            key={group}
            id={group}
            staffRole={staff.role}
            items={itemsOf(group)}
            loading={loading}
            refreshing={first.refreshing}
            onDone={onDone}
            onConflict={onConflict}
          />
        ))
      )}

      {extra.nextCursor && !loading && (
        <div className="requests-page__more">
          {extra.failed && <Notice tone="error">{content.loadMoreFailed}</Notice>}
          <Button busy={extra.loading} busyLabel={content.loadingMore} onClick={loadMore}>
            {content.loadMore}
          </Button>
        </div>
      )}
    </div>
  )
}
