import { Banknote, Plus, Repeat } from 'lucide-react'
import { useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Button } from '../../components/Button/Button.jsx'
import { ChoiceField } from '../../components/ChoiceField/ChoiceField.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog.jsx'
import { EntriesList } from '../../components/EntriesList/EntriesList.jsx'
import { FixedExpensesList } from '../../components/FixedExpensesList/FixedExpensesList.jsx'
import { MonthNav } from '../../components/MonthNav/MonthNav.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { OpenFailure } from '../../components/OpenFailure/OpenFailure.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { Sheet } from '../../components/Sheet/Sheet.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { errorMessages } from '../../content/errors.js'
import { financeContent, incomeContent } from '../../content/finance.js'
import { useLazyDialog } from '../../hooks/useLazyDialog.js'
import { useRescueFocus } from '../../hooks/useRescueFocus.js'
import { usePreloadWhenIdle } from '../../hooks/usePreloadWhenIdle.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import {
  deleteEntry,
  endFixedExpense,
  fetchCategories,
  fetchEntries,
  fetchFixedExpenses,
  fetchMissingIncome,
} from '../../services/financeApi.js'
import { currentMonth, dayKeyOf, formatMonthTitle, formatShortDay, isMonthKey } from '../../utils/clinicDate.js'
import {
  loadEntryForm,
  loadFixedExpenseForm,
  loadIncomeDialog,
  pickEntryForm,
  pickFixedExpenseForm,
  pickIncomeDialog,
} from '../../utils/lazyDialogs.js'
import './FinancePage.css'
import { describeConflict, describeLoadFailure, hasOwnMessage } from '../../utils/apiErrors.js'

const content = financeContent
// Os pacotes do Financeiro (zod e formulários), baixados no tempo ocioso depois da tela pronta.
const IDLE_PRELOAD = [loadEntryForm, loadIncomeDialog, loadFixedExpenseForm]
const FILTERS = [
  { value: 'all', label: content.entries.filters.all },
  { value: 'INCOME', label: content.entries.filters.INCOME },
  { value: 'FIXED', label: content.entries.filters.FIXED },
  { value: 'VARIABLE', label: content.entries.filters.VARIABLE },
]

// O filtro vira parâmetro da API: ganhos por `kind`; gastos fixos e variáveis por `expenseType`.
const filterParams = (filter) => {
  if (filter === 'INCOME') {
    return { kind: 'INCOME' }
  }

  return filter === 'all' ? {} : { expenseType: filter }
}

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
 * com divulgação"), edição e exclusão dos manuais, e "Corrigir valor" nos ganhos de consulta. Entre as
 * duas listas, "Gastos fixos": cadastrar, editar e encerrar o que entra sozinho todo mês (a seção não
 * depende do mês mostrado). O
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
  const entryParams = filterParams(filter)

  const missing = useApiResource((signal) => fetchMissingIncome({ month }, signal), month)
  const entries = useApiResource((signal) => fetchEntries({ month, ...entryParams }, signal), `${month}:${filter}`)
  const categories = useApiResource((signal) => fetchCategories(signal), 'categories')
  // Os gastos fixos não dependem do mês que a tela mostra: um recurso só, que trocar de mês não recarrega.
  const fixed = useApiResource((signal) => fetchFixedExpenses(signal), 'fixed')

  const [notice, setNotice] = useState(null)
  // Depois de agir, o botão que abriu a folha ou o diálogo recebe o foco de volta; se saiu da lista, o foco vai ao título.
  const rescueFocus = useRescueFocus(!missing.refreshing && !entries.refreshing && !fixed.refreshing)
  const [form, setForm] = useState(null)
  const [income, setIncome] = useState(null)
  const entryForm = useLazyDialog(loadEntryForm, pickEntryForm)
  const incomeDialog = useLazyDialog(loadIncomeDialog, pickIncomeDialog)
  const fixedForm = useLazyDialog(loadFixedExpenseForm, pickFixedExpenseForm)
  const [fixedSheet, setFixedSheet] = useState(null)
  const [ending, setEnding] = useState(null)
  const [endState, setEndState] = useState({ busy: false, error: null })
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

  // Só os gastos em vigor aparecem na seção; um lançamento de gasto já encerrado não tem o que editar.
  const fixedInForce = (fixed.data?.fixedExpenses ?? []).filter(({ ended }) => !ended)
  const editableFixedIds = new Set(fixedInForce.map(({ id }) => id))
  const currentFixedMonth = fixed.data?.currentMonth ?? now

  // Só depois de a tela estar pronta: o download antecipado nunca disputa a rede com o que ela mostra.
  usePreloadWhenIdle(IDLE_PRELOAD, {
    enabled: true,
    ready: missing.status !== 'loading' && entries.status !== 'loading' && fixed.status !== 'loading',
  })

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
  const openFixedForm = (item, action, id) => openLazily(fixedForm, { action, id }, () => setFixedSheet({ fixed: item }))
  const openFixedOfEntry = (entry) => {
    const item = fixedInForce.find(({ id }) => id === entry.fixedExpense.id)

    return item ? openFixedForm(item, 'editFixed', entry.id) : undefined
  }

  // O botão de quem pediu fica "Abrindo…" só enquanto o pacote desse diálogo baixa.
  const opening = (lazy, action, id) => lazy.status === 'loading' && requester?.action === action && requester?.id === id
  const openingNow = [entryForm, incomeDialog, fixedForm].some(({ status }) => status === 'loading') ? requester : null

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

  // Um gasto fixo novo ou mudado muda a lista dele, os lançamentos do mês e as categorias sugeridas.
  function reloadFixed() {
    fixed.reload()
    entries.reload()
    categories.reload()
  }

  async function loadMore() {
    const base = entries.data
    setMore({ ...extra, base, loading: true, failed: false })

    try {
      const page = await fetchEntries({ month, ...entryParams, cursor: extra.nextCursor })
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
    rescueFocus(trigger.current)
  }

  function onFixedSaved(result, saved) {
    setFixedSheet(null)
    setNotice({
      tone: 'success',
      text: result === 'created' ? content.notices.fixedCreated(formatMonthTitle(saved.startMonth)) : content.notices.fixedUpdated,
    })
    reloadFixed()
    rescueFocus(trigger.current)
  }

  function onFixedDeleted(count) {
    setFixedSheet(null)
    setNotice({ tone: 'success', text: content.notices.fixedDeleted(count) })
    reloadFixed()
    rescueFocus()
  }

  function onFixedGone() {
    setFixedSheet(null)
    setEnding(null)
    setNotice({ tone: 'warning', text: content.errors.fixedGone })
    reloadFixed()
    rescueFocus()
  }

  async function confirmEnd() {
    setEndState({ busy: true, error: null })

    try {
      await endFixedExpense(ending.id)
      setEnding(null)
      setNotice({ tone: 'success', text: content.notices.fixedEnded })
      reloadFixed()
      rescueFocus()
    } catch (error) {
      if (error.status === 404 || error.code === 'FIXED_EXPENSE_ENDED') {
        onFixedGone()
      } else if (error.status === 422) {
        // Gasto fixo que ainda não começou: não há mês para encerrar; o caminho é apagar o cadastro.
        setEndState({ busy: false, error: content.errors.endNotStarted })
      } else {
        setEndState({ busy: false, error: describeConflict(error) ?? (hasOwnMessage(error) ? error.message : errorMessages.unexpected) })
      }
    }
  }

  function onEntryGone() {
    setForm(null)
    setNotice({ tone: 'warning', text: content.errors.notFound })
    entries.reload()
    rescueFocus(trigger.current)
  }

  function onIncomeDone(updated) {
    setIncome(null)
    setNotice({ tone: 'success', text: content.notices.incomeSaved(updated.patient.name) })
    reloadAll()
    rescueFocus(trigger.current)
  }

  function onIncomeConflict() {
    setIncome(null)
    setNotice({ tone: 'warning', text: content.errors.staleIncome })
    reloadAll()
    rescueFocus(trigger.current)
  }

  async function confirmDelete() {
    setDeleteState({ busy: true, error: null })

    try {
      await deleteEntry(deleting.id)
      setDeleting(null)
      setNotice({ tone: 'success', text: content.notices.deleted })
      entries.reload()
      rescueFocus()
    } catch (error) {
      if (error.status === 404) {
        setDeleting(null)
        setNotice({ tone: 'warning', text: content.errors.notFound })
        entries.reload()
        rescueFocus()
      } else {
        let text = errorMessages.unexpected

        if (error.code === 'LINKED_TO_APPOINTMENT') {
          text = content.errors.linkedIncome
        } else if (describeConflict(error)) {
          text = describeConflict(error)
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

      {[entryForm, incomeDialog, fixedForm].some(({ status }) => status === 'failed') && (
        <OpenFailure onRetry={() => retryOpen.current?.()} />
      )}

      <section className="finance-page__section" aria-labelledby="finance-missing" aria-busy={missing.refreshing || undefined}>
        <h2 id="finance-missing">
          {missing.status === 'ready'
            ? `${content.missing.title} (${extraMissing.nextCursor ? content.missing.countAtLeast(missingRows.length) : missingRows.length})`
            : content.missing.title}
        </h2>

        {missing.status === 'loading' && <SectionSkeleton />}

        {missing.status === 'error' && (
          <div className="finance-page__error">
            <Notice tone="error">{describeLoadFailure(missing.error, content.missing.loadFailed)}</Notice>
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

      <section className="finance-page__section" aria-labelledby="finance-fixed" aria-busy={fixed.refreshing || undefined}>
        <div className="finance-page__fixed-header">
          <h2 id="finance-fixed">
            {fixed.status === 'ready' ? content.fixed.titleWithCount(fixedInForce.length) : content.fixed.title}
          </h2>
          <Button
            icon={Plus}
            busy={opening(fixedForm, 'new-fixed', undefined)}
            busyLabel={incomeContent.opening}
            onClick={() => openFixedForm(null, 'new-fixed')}
            onPointerEnter={fixedForm.preload}
            onFocus={fixedForm.preload}
          >
            {content.fixed.create}
          </Button>
        </div>
        <p className="finance-page__hint">{content.fixed.intro}</p>

        {fixed.status === 'loading' && (
          <>
            <output className="visually-hidden">{content.fixed.loading}</output>
            <SectionSkeleton />
          </>
        )}

        {fixed.status === 'error' && (
          <div className="finance-page__error">
            <Notice tone="error">{describeLoadFailure(fixed.error, content.fixed.loadFailed)}</Notice>
            <Button onClick={fixed.reload}>{content.fixed.retry}</Button>
          </div>
        )}

        {fixed.status === 'ready' && fixedInForce.length === 0 && (
          <div className="finance-page__empty-block">
            <Repeat className="finance-page__empty-icon" aria-hidden="true" strokeWidth={1.5} />
            <p>{content.fixed.empty}</p>
            <p className="finance-page__hint">{content.fixed.emptyHint}</p>
            <Button
              busy={opening(fixedForm, 'new-fixed-empty', undefined)}
              busyLabel={incomeContent.opening}
              onClick={() => openFixedForm(null, 'new-fixed-empty')}
              onPointerEnter={fixedForm.preload}
              onFocus={fixedForm.preload}
            >
              {content.fixed.create}
            </Button>
          </div>
        )}

        {fixed.status === 'ready' && fixedInForce.length > 0 && (
          <FixedExpensesList
            items={fixedInForce}
            online={online}
            opening={fixedForm.status === 'loading' && requester?.action === 'edit-fixed' ? requester.id : null}
            openingLabel={incomeContent.opening}
            onPrepare={fixedForm.preload}
            onEdit={(item) => openFixedForm(item, 'edit-fixed', item.id)}
            onEnd={(item) => {
              setEndState({ busy: false, error: null })
              setEnding(item)
            }}
          />
        )}
      </section>

      <section className="finance-page__section" aria-labelledby="finance-entries" aria-busy={entries.refreshing || undefined}>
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
            <Notice tone="error">{describeLoadFailure(entries.error, content.entries.loadFailed)}</Notice>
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
            editableFixedIds={editableFixedIds}
            onPrepare={(action) => {
              if (action === 'fix') {
                incomeDialog.preload()
              } else if (action === 'editFixed') {
                fixedForm.preload()
              } else {
                entryForm.preload()
              }
            }}
            onEdit={(entry) => openEntryForm(entry, 'edit')}
            onDelete={(entry) => {
              setDeleteState({ busy: false, error: null })
              setDeleting(entry)
            }}
            onFixValue={(entry) => openIncomeDialog(appointmentOfEntry(entry), 'fix', entry.id)}
            onEditFixed={openFixedOfEntry}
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

      {fixedSheet && fixedForm.Dialog && (
        <Sheet
          title={fixedSheet.fixed ? content.fixedForm.titleEdit : content.fixedForm.titleNew}
          onClose={closeDialog(setFixedSheet)}
          focusFirstField
        >
          <fixedForm.Dialog
            fixed={fixedSheet.fixed}
            categories={categories.data ?? []}
            currentMonth={currentFixedMonth}
            onSaved={onFixedSaved}
            onDeleted={onFixedDeleted}
            onGone={onFixedGone}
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

      {ending && (
        <ConfirmDialog
          title={content.endDialog.title(ending.category)}
          text={content.endDialog.text(formatMonthTitle(currentFixedMonth))}
          confirmLabel={content.endDialog.confirm}
          busyLabel={content.endDialog.busy}
          hard
          busy={endState.busy}
          error={endState.error}
          offline={!online}
          onConfirm={confirmEnd}
          onClose={() => setEnding(null)}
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
