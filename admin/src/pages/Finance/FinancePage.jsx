import { Banknote, Plus } from 'lucide-react'
import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '../../components/Button/Button.jsx'
import { ChoiceField } from '../../components/ChoiceField/ChoiceField.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog.jsx'
import { EntriesList } from '../../components/EntriesList/EntriesList.jsx'
import { MonthNav } from '../../components/MonthNav/MonthNav.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { OpenFailure } from '../../components/OpenFailure/OpenFailure.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { Sheet } from '../../components/Sheet/Sheet.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { errorMessages } from '../../content/errors.js'
import { financeContent, incomeContent } from '../../content/finance.js'
import { useLazyDialog } from '../../hooks/useLazyDialog.js'
import { usePreloadWhenIdle } from '../../hooks/usePreloadWhenIdle.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import {
  deleteEntry,
  fetchCategories,
  fetchEntries,
  fetchMissingIncome,
} from '../../services/financeApi.js'
import { currentMonth, dayKeyOf, formatShortDay, isMonthKey } from '../../utils/clinicDate.js'
import { loadEntryForm, loadIncomeDialog, pickEntryForm, pickIncomeDialog } from '../../utils/lazyDialogs.js'
import './FinancePage.css'
import { hasOwnMessage } from '../../utils/apiErrors.js'

const content = financeContent
// Os dois pacotes do Financeiro (zod e formulário), baixados no tempo ocioso depois da tela pronta.
const IDLE_PRELOAD = [loadEntryForm, loadIncomeDialog]
const FILTERS = [
  { value: 'all', label: content.entries.filters.all },
  { value: 'INCOME', label: content.entries.filters.INCOME },
  { value: 'EXPENSE', label: content.entries.filters.EXPENSE },
]

function SectionSkeleton() {
  return (
    <div aria-hidden="true" className="finance-page__skeleton">
      <Skeleton size="long" />
      <Skeleton />
    </div>
  )
}

// O que a tela de valor precisa de uma consulta ligada a um lançamento de ganho.
const appointmentOfEntry = ({ appointment }) => ({
  id: appointment.id,
  startsAt: appointment.startsAt,
  patient: { name: appointment.patientName },
})

/**
 * Financeiro (docs/design-painel-administrativo.md, 7.10), só da proprietária. É registro interno,
 * não cobrança. Por mês: "Consultas sem valor informado" (cada uma com "Informar valor", que abre o
 * diálogo de valor) e os lançamentos de ganho e gasto, com filtro, "Novo lançamento" (inclusive "Gasto
 * com divulgação"), edição e exclusão dos manuais, e "Corrigir valor" nos ganhos de consulta. O
 * dinheiro vem só de /api/admin/finance/*. O formulário e o diálogo de valor são baixados ao abrir (o botão
 * mostra "Abrindo…"; se o pacote falhar, um aviso oferece "Tentar de novo") e, antes, no tempo ocioso.
 */
export function FinancePage() {
  const online = useOnlineStatus()
  const [params, setParams] = useSearchParams()
  const now = currentMonth()
  const requested = params.get('mes')
  // Só vale um mês real e que não seja o futuro; qualquer outro texto volta ao mês atual.
  const month = isMonthKey(requested) && requested <= now ? requested : now
  const [filter, setFilter] = useState('all')
  const kind = filter === 'all' ? undefined : filter

  const missing = useApiResource((signal) => fetchMissingIncome({ month }, signal), month)
  const entries = useApiResource((signal) => fetchEntries({ month, kind }, signal), `${month}:${filter}`)
  const categories = useApiResource((signal) => fetchCategories(signal), 'categories')

  const [notice, setNotice] = useState(null)
  const [form, setForm] = useState(null)
  const [income, setIncome] = useState(null)
  const entryForm = useLazyDialog(loadEntryForm, pickEntryForm)
  const incomeDialog = useLazyDialog(loadIncomeDialog, pickIncomeDialog)
  // Quem pediu a abertura (para o botão certo ficar "Abrindo…"), como tentar de novo e o botão a que o foco volta.
  const [requester, setRequester] = useState(null)
  const retryOpen = useRef(null)
  const trigger = useRef(null)
  const [deleting, setDeleting] = useState(null)
  const [deleteState, setDeleteState] = useState({ busy: false, error: null })
  const [more, setMore] = useState({ base: null, pages: [], nextCursor: null, loading: false, failed: false })
  const [moreMissing, setMoreMissing] = useState({ base: null, pages: [], nextCursor: null, loading: false, failed: false })

  // As páginas extras só valem para a primeira página a que se somam (identidade do objeto).
  const extra =
    entries.data && more.base === entries.data
      ? more
      : { pages: [], nextCursor: entries.data?.nextCursor ?? null, loading: false, failed: false }
  const rows = [...(entries.data?.entries ?? []), ...extra.pages.flatMap((page) => page.entries)]

  // O mesmo para as consultas sem valor (50 por página, cursor da API).
  const extraMissing =
    missing.data && moreMissing.base === missing.data
      ? moreMissing
      : { pages: [], nextCursor: missing.data?.nextCursor ?? null, loading: false, failed: false }
  const missingRows = [...(missing.data?.appointments ?? []), ...extraMissing.pages.flatMap((page) => page.appointments)]

  // Só depois de a tela estar pronta: o download antecipado nunca disputa a rede com o que ela mostra.
  usePreloadWhenIdle(IDLE_PRELOAD, { enabled: true, ready: missing.status !== 'loading' && entries.status !== 'loading' })

  // Abre um diálogo cujo pacote é baixado agora: `who` diz qual botão fica ocupado. O botão clicado (o elemento
  // em foco) perde o foco enquanto está ocupado: ele o recebe de volta antes de o diálogo abrir.
  function openLazily(lazy, who, show) {
    const element = document.activeElement
    const attempt = async () => {
      setRequester(who)

      if (await lazy.load()) {
        trigger.current = element?.isConnected ? element : null
        trigger.current?.focus()
        show()
      }
    }

    retryOpen.current = attempt
    return attempt()
  }

  const openEntryForm = (entry, action) => openLazily(entryForm, { action, id: entry?.id }, () => setForm({ entry }))
  const openIncomeDialog = (appointment, action, id) =>
    openLazily(incomeDialog, { action, id }, () => setIncome({ appointment, mode: 'correct' }))

  // O botão de quem pediu fica "Abrindo…" só enquanto o pacote desse diálogo baixa.
  const opening = (lazy, action, id) => lazy.status === 'loading' && requester?.action === action && requester?.id === id
  const openingNow = entryForm.status === 'loading' || incomeDialog.status === 'loading' ? requester : null

  const closeDialog = (close) => () => {
    close(null)
    trigger.current?.focus()
  }

  function goToMonth(target) {
    setParams(target === now ? {} : { mes: target }, { replace: true })
    setNotice(null)
  }

  function reloadAll() {
    missing.reload()
    entries.reload()
  }

  async function loadMore() {
    const base = entries.data
    setMore({ ...extra, base, loading: true, failed: false })

    try {
      const page = await fetchEntries({ month, kind, cursor: extra.nextCursor })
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

  async function loadMoreMissing() {
    const base = missing.data
    setMoreMissing({ ...extraMissing, base, loading: true, failed: false })

    try {
      const page = await fetchMissingIncome({ month, cursor: extraMissing.nextCursor })
      setMoreMissing((current) => ({
        base,
        pages: [...(current.base === base ? current.pages : []), page],
        nextCursor: page.nextCursor,
        loading: false,
        failed: false,
      }))
    } catch {
      setMoreMissing((current) => ({ ...current, base, loading: false, failed: true }))
    }
  }

  function onSaved(result) {
    setForm(null)
    setNotice({ tone: 'success', text: result === 'created' ? content.notices.created : content.notices.updated })
    entries.reload()
    categories.reload()
  }

  function onEntryGone() {
    setForm(null)
    setNotice({ tone: 'warning', text: content.errors.notFound })
    entries.reload()
  }

  function onIncomeDone(updated) {
    setIncome(null)
    setNotice({ tone: 'success', text: content.notices.incomeSaved(updated.patient.name) })
    reloadAll()
  }

  function onIncomeConflict() {
    setIncome(null)
    setNotice({ tone: 'warning', text: content.errors.staleIncome })
    reloadAll()
  }

  async function confirmDelete() {
    setDeleteState({ busy: true, error: null })

    try {
      await deleteEntry(deleting.id)
      setDeleting(null)
      setNotice({ tone: 'success', text: content.notices.deleted })
      entries.reload()
    } catch (error) {
      if (error.status === 404) {
        setDeleting(null)
        setNotice({ tone: 'warning', text: content.errors.notFound })
        entries.reload()
      } else {
        let text = errorMessages.unexpected

        if (error.code === 'LINKED_TO_APPOINTMENT') {
          text = content.errors.linkedIncome
        } else if (hasOwnMessage(error)) {
          text = error.message
        }

        setDeleteState({ busy: false, error: text })
      }
    }
  }

  return (
    <div className="finance-page">
      <div className="finance-page__header">
        <PageHeading>{content.pageTitle}</PageHeading>
        <MonthNav month={month} max={now} onChange={goToMonth} />
      </div>

      <Notice tone="info">{content.internalNote}</Notice>

      {notice && (
        <Notice tone={notice.tone} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      {(entryForm.status === 'failed' || incomeDialog.status === 'failed') && (
        <OpenFailure onRetry={() => retryOpen.current?.()} />
      )}

      <section className="finance-page__section" aria-labelledby="finance-missing">
        <h2 id="finance-missing">
          {missing.status === 'ready'
            ? `${content.missing.title} (${extraMissing.nextCursor ? content.missing.countAtLeast(missingRows.length) : missingRows.length})`
            : content.missing.title}
        </h2>

        {missing.status === 'loading' && <SectionSkeleton />}

        {missing.status === 'error' && (
          <div className="finance-page__error">
            <Notice tone="error">{content.missing.loadFailed}</Notice>
            <Button onClick={missing.reload}>{content.entries.retry}</Button>
          </div>
        )}

        {missing.status === 'ready' && missingRows.length === 0 && (
          <p className="finance-page__empty">{content.missing.empty}</p>
        )}

        {missing.status === 'ready' && missingRows.length > 0 && (
          <ul className="finance-page__missing" role="list">
            {missingRows.map((appointment) => (
              <li key={appointment.id} className="finance-page__missing-item">
                <div>
                  <p className="finance-page__missing-name">{appointment.patient.name}</p>
                  <p className="finance-page__missing-meta">
                    {formatShortDay(dayKeyOf(appointment.startsAt))} · {appointment.service.name}
                  </p>
                </div>
                <Button
                  disabled={!online}
                  busy={opening(incomeDialog, 'missing', appointment.id)}
                  busyLabel={incomeContent.opening}
                  aria-label={content.missing.actionLabel(appointment.patient.name)}
                  onClick={() => openIncomeDialog(appointment, 'missing', appointment.id)}
                  onPointerEnter={incomeDialog.preload}
                  onFocus={incomeDialog.preload}
                >
                  {content.missing.action}
                </Button>
              </li>
            ))}
          </ul>
        )}

        {missing.status === 'ready' && extraMissing.nextCursor && (
          <div className="finance-page__more">
            {extraMissing.failed && <Notice tone="error">{content.missing.loadMoreFailed}</Notice>}
            <Button busy={extraMissing.loading} busyLabel={content.entries.loadingMore} onClick={loadMoreMissing}>
              {content.missing.loadMore}
            </Button>
          </div>
        )}
      </section>

      <section className="finance-page__section" aria-labelledby="finance-entries">
        <div className="finance-page__entries-header">
          <h2 id="finance-entries">{content.entries.title}</h2>
          <Button
            variant="primary"
            icon={Plus}
            busy={opening(entryForm, 'new', undefined)}
            busyLabel={incomeContent.opening}
            onClick={() => openEntryForm(null, 'new')}
            onPointerEnter={entryForm.preload}
            onFocus={entryForm.preload}
          >
            {content.entries.create}
          </Button>
        </div>

        <ChoiceField
          legend={content.entries.filterLegend}
          name="finance-filter"
          options={FILTERS}
          value={filter}
          onChange={setFilter}
        />

        {entries.status === 'loading' && <SectionSkeleton />}

        {entries.status === 'error' && (
          <div className="finance-page__error">
            <Notice tone="error">{content.entries.loadFailed}</Notice>
            <Button onClick={entries.reload}>{content.entries.retry}</Button>
          </div>
        )}

        {entries.status === 'ready' && rows.length === 0 && (
          <div className="finance-page__empty-block">
            <Banknote className="finance-page__empty-icon" aria-hidden="true" strokeWidth={1.5} />
            <p>{content.entries.empty}</p>
            <Button
              busy={opening(entryForm, 'new-empty', undefined)}
              busyLabel={incomeContent.opening}
              onClick={() => openEntryForm(null, 'new-empty')}
              onPointerEnter={entryForm.preload}
              onFocus={entryForm.preload}
            >
              {content.entries.create}
            </Button>
          </div>
        )}

        {entries.status === 'ready' && rows.length > 0 && (
          <EntriesList
            entries={rows}
            online={online}
            opening={openingNow}
            onPrepare={(action) => (action === 'fix' ? incomeDialog.preload() : entryForm.preload())}
            onEdit={(entry) => openEntryForm(entry, 'edit')}
            onDelete={(entry) => {
              setDeleteState({ busy: false, error: null })
              setDeleting(entry)
            }}
            onFixValue={(entry) => openIncomeDialog(appointmentOfEntry(entry), 'fix', entry.id)}
          />
        )}

        {entries.status === 'ready' && extra.nextCursor && (
          <div className="finance-page__more">
            {extra.failed && <Notice tone="error">{content.entries.loadMoreFailed}</Notice>}
            <Button busy={extra.loading} busyLabel={content.entries.loadingMore} onClick={loadMore}>
              {content.entries.loadMore}
            </Button>
          </div>
        )}
      </section>

      {form && entryForm.Dialog && (
        <Sheet
          title={form.entry ? content.form.titleEdit : content.form.titleNew}
          onClose={closeDialog(setForm)}
          focusFirstField
        >
          <entryForm.Dialog
            entry={form.entry}
            categories={categories.data ?? []}
            onSaved={onSaved}
            onGone={onEntryGone}
          />
        </Sheet>
      )}

      {income && incomeDialog.Dialog && (
        <incomeDialog.Dialog
          appointment={income.appointment}
          mode={income.mode}
          onClose={closeDialog(setIncome)}
          onDone={onIncomeDone}
          onConflict={onIncomeConflict}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={content.deleteDialog.title}
          text={content.deleteDialog.text(deleting.description || deleting.category || content.entries.noDescription)}
          confirmLabel={content.deleteDialog.confirm}
          busyLabel={content.deleteDialog.busy}
          hard
          busy={deleteState.busy}
          error={deleteState.error}
          offline={!online}
          onConfirm={confirmDelete}
          onClose={() => setDeleting(null)}
        />
      )}
    </div>
  )
}
