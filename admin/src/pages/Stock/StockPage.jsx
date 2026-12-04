import { Package, Plus } from 'lucide-react'
import { useState } from 'react'
import { Button } from '../../components/Button/Button.jsx'
import { CheckboxField } from '../../components/CheckboxField/CheckboxField.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { Sheet } from '../../components/Sheet/Sheet.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { StockItemForm } from '../../components/StockItemForm/StockItemForm.jsx'
import { StockRow } from '../../components/StockRow/StockRow.jsx'
import { errorMessages } from '../../content/errors.js'
import { stockContent } from '../../content/stock.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { fetchItems, recordEvent, undoEvent } from '../../services/stockApi.js'
import { describeRateLimit, hasOwnMessage, isForbidden } from '../../utils/apiErrors.js'
import { describeStatus } from '../../utils/stock.js'
import './StockPage.css'

const content = stockContent
const byName = (a, b) => a.name.localeCompare(b.name, 'pt-BR')

function describeFailure(error) {
  if (error.status === 429) {
    return describeRateLimit(error)
  }

  if (isForbidden(error)) {
    return content.errors.forbidden
  }

  if (hasOwnMessage(error)) {
    return error.message
  }

  return errorMessages.unexpected
}

/**
 * Estoque (docs/design-painel-administrativo.md, 7.9): a lista dos itens com a situação de cada um,
 * os botões "Acabou" e "Reposto" (a linha muda na hora com o item que a API devolve), "Desfazer
 * último registro", "Editar" e "Incluir item". Sem valores. Quem tem `stock.manage` (proprietária e
 * recepção) vê tudo; a API confere de novo.
 */
export function StockPage() {
  const online = useOnlineStatus()
  const [showInactive, setShowInactive] = useState(false)
  const items = useApiResource((signal) => fetchItems({ includeInactive: showInactive }, signal), `stock:${showInactive}`)
  const [notice, setNotice] = useState(null)
  const [form, setForm] = useState(null)
  const [undoing, setUndoing] = useState(null)
  const [undoState, setUndoState] = useState({ busy: false, error: null })
  const [busyId, setBusyId] = useState(null)
  // Os itens que o servidor devolveu depois de uma ação, por cima da lista carregada (a identidade
  // da lista carregada diz a que lista eles se aplicam).
  const [local, setLocal] = useState({ base: null, changed: new Map() })

  const changed = items.data && local.base === items.data ? local.changed : new Map()
  const rows = items.data
    ? [...items.data.map((item) => changed.get(item.id) ?? item), ...[...changed.values()].filter((item) => !items.data.some(({ id }) => id === item.id))]
        .filter((item) => item.active || showInactive)
        .sort(byName)
    : []

  function apply(item) {
    setLocal((current) => {
      const next = new Map(current.base === items.data ? current.changed : [])
      next.set(item.id, item)
      return { base: items.data, changed: next }
    })
  }

  function refresh(message) {
    setNotice({ tone: 'warning', text: message })
    items.reload()
  }

  async function register(item, kind) {
    setBusyId(item.id)
    setNotice(null)

    try {
      apply(await recordEvent(item.id, kind))
      setNotice({
        tone: 'success',
        text: kind === 'RAN_OUT' ? content.notices.ranOut(item.name) : content.notices.restocked(item.name),
      })
    } catch (error) {
      if (error.code === 'STOCK_ALREADY_OUT') {
        refresh(content.errors.alreadyOut)
      } else if (error.code === 'STOCK_ITEM_INACTIVE') {
        refresh(content.errors.inactive)
      } else if (error.status === 404) {
        refresh(content.errors.notFound)
      } else {
        setNotice({ tone: 'error', text: describeFailure(error) })
      }
    } finally {
      setBusyId(null)
    }
  }

  async function confirmUndo() {
    setUndoState({ busy: true, error: null })

    try {
      const item = await undoEvent(undoing.lastEvent.id)
      apply(item)
      setUndoing(null)
      setNotice({ tone: 'success', text: content.notices.undone(item.name) })
    } catch (error) {
      if (error.code === 'NOT_LAST_EVENT') {
        setUndoing(null)
        refresh(content.errors.notLast)
      } else if (error.status === 404) {
        setUndoing(null)
        refresh(content.errors.notFound)
      } else {
        setUndoState({ busy: false, error: describeFailure(error) })
      }
    }
  }

  function onSaved(item, result) {
    setForm(null)

    if (result === 'unchanged') {
      return
    }

    apply(item)
    setNotice({ tone: 'success', text: result === 'created' ? content.notices.created(item.name) : content.notices.updated(item.name) })
  }

  function onGone() {
    setForm(null)
    refresh(content.errors.notFound)
  }

  return (
    <div className="stock-page">
      <div className="stock-page__header">
        <PageHeading>{content.pageTitle}</PageHeading>
        <Button variant="primary" icon={Plus} disabled={!online} onClick={() => setForm({ item: null })}>
          {content.include}
        </Button>
      </div>

      <CheckboxField
        label={content.showInactive}
        checked={showInactive}
        onChange={(event) => setShowInactive(event.target.checked)}
      />

      {notice && (
        <Notice tone={notice.tone} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      {items.status === 'loading' && (
        <div className="stock-page__skeletons card-grid card-grid--even">
          <output className="visually-hidden">{content.loading}</output>
          {[0, 1, 2, 3].map((index) => (
            <div key={index} className="stock-page__skeleton" aria-hidden="true">
              <Skeleton size="long" />
              <Skeleton size="short" />
            </div>
          ))}
        </div>
      )}

      {items.status === 'error' && (
        <div className="stock-page__error">
          <Notice tone="error">{content.loadFailed}</Notice>
          <Button onClick={items.reload}>{content.retry}</Button>
        </div>
      )}

      {items.status === 'ready' && rows.length === 0 && (
        <div className="stock-page__empty">
          <Package className="stock-page__empty-icon" aria-hidden="true" strokeWidth={1.5} />
          <p>{content.empty}</p>
          <Button disabled={!online} onClick={() => setForm({ item: null })}>
            {content.include}
          </Button>
        </div>
      )}

      {items.status === 'ready' && rows.length > 0 && (
        <ul className="stock-page__list card-grid card-grid--even" role="list">
          {rows.map((item) => (
            <StockRow
              key={item.id}
              item={item}
              online={online}
              busy={busyId === item.id}
              onRanOut={(target) => register(target, 'RAN_OUT')}
              onRestocked={(target) => register(target, 'RESTOCKED')}
              onUndo={(target) => {
                setUndoState({ busy: false, error: null })
                setUndoing(target)
              }}
              onEdit={(target) => setForm({ item: target })}
            />
          ))}
        </ul>
      )}

      {form && (
        <Sheet
          title={form.item ? content.form.titleEdit : content.form.titleNew}
          onClose={() => setForm(null)}
          focusFirstField
        >
          <StockItemForm item={form.item} onSaved={onSaved} onGone={onGone} />
        </Sheet>
      )}

      {undoing && (
        <ConfirmDialog
          title={content.undoDialog.title}
          text={content.undoDialog.text(undoing.name, describeStatus(undoing))}
          confirmLabel={content.undoDialog.confirm}
          busyLabel={content.undoDialog.busy}
          busy={undoState.busy}
          error={undoState.error}
          offline={!online}
          onConfirm={confirmUndo}
          onClose={() => setUndoing(null)}
        />
      )}
    </div>
  )
}
