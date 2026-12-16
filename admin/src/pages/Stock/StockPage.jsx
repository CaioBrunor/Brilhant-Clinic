import { Package, Plus } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/Button/Button.jsx'
import { ConfirmDialog } from '../../components/ConfirmDialog/ConfirmDialog.jsx'
import { Notice } from '../../components/Notice/Notice.jsx'
import { PageHeading } from '../../components/PageHeading/PageHeading.jsx'
import { Sheet } from '../../components/Sheet/Sheet.jsx'
import { Skeleton } from '../../components/Skeleton/Skeleton.jsx'
import { StockCorrectForm } from '../../components/StockCorrectForm/StockCorrectForm.jsx'
import { StockHistory } from '../../components/StockHistory/StockHistory.jsx'
import { StockItemForm } from '../../components/StockItemForm/StockItemForm.jsx'
import { StockRemovedSection } from '../../components/StockRemovedSection/StockRemovedSection.jsx'
import { StockRestockForm } from '../../components/StockRestockForm/StockRestockForm.jsx'
import { StockRow } from '../../components/StockRow/StockRow.jsx'
import { StockSearch } from '../../components/StockSearch/StockSearch.jsx'
import { StockSummary } from '../../components/StockSummary/StockSummary.jsx'
import { stockContent } from '../../content/stock.js'
import { useStaffAuth } from '../../contexts/useStaffAuth.js'
import { useApiResource } from '../../hooks/useApiResource.js'
import { useOnlineStatus } from '../../hooks/useOnlineStatus.js'
import { useRescueFocus } from '../../hooks/useRescueFocus.js'
import { fetchItems, removeItem, updateItem } from '../../services/stockApi.js'
import { describeConflict, describeLoadFailure } from '../../utils/apiErrors.js'
import { hasPermission } from '../../utils/permissions.js'
import {
  describeStockFailure,
  formatQuantity,
  mergeItems,
  SEARCH_MIN_ITEMS,
  searchItems,
  splitItems,
  stockSummary,
} from '../../utils/stock.js'
import './StockPage.css'

const content = stockContent
const NO_CHANGES = { changed: new Map(), gone: new Set() }

// O texto do diálogo de remover: "sem movimento" (o registro inicial não conta) apaga; com movimento, guarda. Se
// ainda há quantidade, a frase "Ainda há 49 frascos." vem antes.
function removeText(item) {
  const still = item.quantityKnown && item.quantity > 0 ? content.removeDialog.stillThere(formatQuantity(item.quantity, item.unit)) : ''

  return still + (item.hasMovements ? content.removeDialog.used(item.name) : content.removeDialog.neverUsed(item.name))
}

/**
 * Estoque com quantidade (docs/design-painel-administrativo.md, 7.9.2): o resumo no alto, os produtos em uso
 * ("Conferir quantidade" e "Em falta" primeiro) com a quantidade, "Repor", "Corrigir" (ou "Informar quantidade"
 * no produto que veio do estoque antigo), "Histórico", "Editar" e "Remover"; "Adicionar produto" sempre à
 * vista; busca a partir de 8 produtos; e "Produtos removidos", com "Restaurar". Os removidos vêm junto, numa
 * chamada só, e a tela os separa. A linha muda na hora com o produto que a API devolve. O valor do produto e
 * o do estoque só aparecem para quem tem `finance.view` (a recepção vê nome e quantidade, sem espaço de valor;
 * a API também não manda a chave). Quem tem `stock.manage` usa a tela; a API confere de novo.
 */
export function StockPage() {
  const online = useOnlineStatus()
  const { permissions } = useStaffAuth()
  const withMoney = hasPermission(permissions, 'finance.view')
  const items = useApiResource((signal) => fetchItems({ includeInactive: true }, signal), 'stock')
  const [notice, setNotice] = useState(null)
  // A folha aberta: `{ kind: 'form' | 'restock' | 'correct' | 'inform' | 'history', item }` (no formulário, `item` null = adicionar).
  const [sheet, setSheet] = useState(null)
  const [removing, setRemoving] = useState(null)
  const [removeState, setRemoveState] = useState({ busy: false, error: null })
  const [busyId, setBusyId] = useState(null)
  const [query, setQuery] = useState('')
  const [removedOpen, setRemovedOpen] = useState(false)
  // Depois de agir, o botão pode ter ficado desabilitado ou sumido: o foco volta a ele ou vai ao título da tela.
  const rescueFocus = useRescueFocus(!items.refreshing)
  // O botão que abriu a folha ou um diálogo (o foco volta a ele, se continuar na tela).
  const opener = useRef(null)
  // O que o servidor devolveu depois de uma ação, por cima da lista carregada: produtos trocados
  // (`changed`) e apagados (`gone`). A identidade da lista carregada diz a que lista isso se aplica.
  const [local, setLocal] = useState({ base: null, ...NO_CHANGES })

  const ready = items.status === 'ready'
  const pending = items.data && local.base === items.data ? local : NO_CHANGES
  const { active, removed } = splitItems(items.data ? mergeItems(items.data, pending) : [])
  const summary = stockSummary(active, { withMoney })
  const toCheck = active.filter((item) => item.status === 'CHECK').length
  const showSearch = active.length >= SEARCH_MIN_ITEMS
  const term = showSearch ? query.trim() : ''
  const shown = searchItems(active, term)
  const isEmpty = ready && active.length === 0

  // A seção some quando o último removido volta à lista; quando reaparecer, volta fechada.
  if (removed.length === 0 && removedOpen) {
    setRemovedOpen(false)
  }

  // Sem produto em uso, o botão do alto sai da tela (o do painel vazio o substitui): o foco que estava nele não cai no <body>.
  useEffect(() => {
    if (isEmpty) {
      rescueFocus()
    }
  }, [isEmpty, rescueFocus])

  function update(change) {
    setLocal((current) => {
      const fresh = current.base === items.data
      const next = { base: items.data, changed: new Map(fresh ? current.changed : []), gone: new Set(fresh ? current.gone : []) }

      change(next)

      return next
    })
  }

  const apply = (item) =>
    update((next) => {
      next.changed.set(item.id, item)
      next.gone.delete(item.id)
    })

  const drop = (id) =>
    update((next) => {
      next.changed.delete(id)
      next.gone.add(id)
    })

  function refresh(message) {
    setNotice({ tone: 'warning', text: message })
    items.reload()
  }

  // "Restaurar": um pedido que troca o produto na lista pelo que o servidor devolve.
  async function runOnItem(item, request, success) {
    const trigger = document.activeElement
    setBusyId(item.id)
    setNotice(null)

    try {
      apply(await request())
      setNotice({ tone: 'success', text: success })
    } catch (error) {
      if (error.code === 'STOCK_ITEM_INACTIVE') {
        refresh(content.errors.inactive)
      } else if (error.status === 404) {
        drop(item.id)
        refresh(content.errors.notFound)
      } else {
        setNotice({ tone: 'error', text: describeStockFailure(error) })
      }
    } finally {
      setBusyId(null)
      rescueFocus(trigger)
    }
  }

  const restore = (item) => runOnItem(item, () => updateItem(item.id, { active: true }), content.notices.restored(item.name))

  async function confirmRemove() {
    setRemoveState({ busy: true, error: null })

    try {
      const result = await removeItem(removing.id)

      // O aviso diz o que o servidor de fato fez, não o que o diálogo previa.
      if (result.outcome === 'DELETED') {
        drop(result.id)
        setNotice({ tone: 'success', text: content.notices.deleted(removing.name) })
      } else {
        apply(result.item)
        setNotice({ tone: 'success', text: content.notices.archived(removing.name) })
      }

      setRemoving(null)
      rescueFocus(opener.current)
    } catch (error) {
      if (error.status === 404) {
        drop(removing.id)
        setRemoving(null)
        refresh(content.errors.notFound)
        rescueFocus()
      } else {
        setRemoveState({ busy: false, error: describeStockFailure(error) })
      }
    }
  }

  function openSheet(kind, item = null) {
    opener.current = document.activeElement
    setSheet({ kind, item })
  }

  function closeSheet() {
    setSheet(null)
    rescueFocus(opener.current)
  }

  function askRemove(item) {
    opener.current = document.activeElement
    setRemoveState({ busy: false, error: null })
    setRemoving(item)
  }

  function onFormSaved(item, result) {
    closeSheet()

    if (result === 'unchanged') {
      return
    }

    apply(item)
    const text = {
      created: content.notices.created(item.name, formatQuantity(item.quantity, item.unit)),
      updated: content.notices.updated(item.name),
      restored: content.notices.restored(item.name),
    }[result]

    setNotice({ tone: 'success', text })
  }

  function onRestocked(item, arrived) {
    closeSheet()
    apply(item)
    // A quantidade do aviso é a da RESPOSTA, não a da prévia (que pode ter ficado velha).
    setNotice({ tone: 'success', text: content.notices.restocked(item.name, arrived, formatQuantity(item.quantity, item.unit)) })
  }

  function onCorrected(item) {
    const informed = sheet.kind === 'inform'

    closeSheet()
    apply(item)
    const quantityText = formatQuantity(item.quantity, item.unit)

    setNotice({
      tone: 'success',
      text: informed ? content.notices.informed(item.name, quantityText) : content.notices.corrected(item.name, quantityText),
    })
  }

  // Outra pessoa mexeu na quantidade enquanto a folha estava aberta: a folha fecha e a lista recarrega.
  function onQuantityChanged() {
    setSheet(null)
    refresh(describeConflict({ code: 'STOCK_QUANTITY_CHANGED' }))
    rescueFocus(opener.current)
  }

  function onInactive() {
    setSheet(null)
    refresh(content.errors.inactive)
    rescueFocus(opener.current)
  }

  function onGone() {
    setSheet(null)
    refresh(content.errors.notFound)
    rescueFocus()
  }

  const renderRow = (item) => (
    <StockRow
      key={item.id}
      item={item}
      online={online}
      busy={busyId === item.id}
      withMoney={withMoney}
      onRestock={(target) => openSheet('restock', target)}
      onCorrect={(target) => openSheet('correct', target)}
      onInform={(target) => openSheet('inform', target)}
      onHistory={(target) => openSheet('history', target)}
      onEdit={(target) => openSheet('form', target)}
      onRemove={askRemove}
      onRestore={restore}
    />
  )

  return (
    <div className="stock-page">
      <div className="stock-page__header">
        <div className="stock-page__intro">
          <PageHeading>{content.pageTitle}</PageHeading>
          {!isEmpty && <p className="stock-page__usage">{content.usage}</p>}
        </div>
        {!isEmpty && (
          <Button className="stock-page__add" variant="primary" icon={Plus} disabled={!online} onClick={() => openSheet('form')}>
            {content.add}
          </Button>
        )}
      </div>

      {ready && toCheck > 0 && <Notice tone="warning">{content.checkNotice(toCheck)}</Notice>}

      {notice && (
        <Notice tone={notice.tone} onClose={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      {ready && active.length > 0 && <StockSummary summary={summary} />}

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
          <Notice tone="error">{describeLoadFailure(items.error, content.loadFailed)}</Notice>
          <Button onClick={items.reload}>{content.retry}</Button>
        </div>
      )}

      {isEmpty && (
        <div className="stock-page__empty">
          <Package className="stock-page__empty-icon" aria-hidden="true" strokeWidth={1.5} />
          {removed.length === 0 ? (
            <>
              <h2>{content.empty.title}</h2>
              <p>{content.empty.text}</p>
            </>
          ) : (
            <p>{content.empty.onlyRemoved}</p>
          )}
          <Button variant="primary" icon={Plus} disabled={!online} onClick={() => openSheet('form')}>
            {content.add}
          </Button>
        </div>
      )}

      {showSearch && <StockSearch query={query} count={shown.length} onChange={setQuery} />}

      {ready && active.length > 0 && (
        <section>
          <h2 className="visually-hidden">{content.inUse}</h2>
          {shown.length > 0 && (
            <ul className="stock-page__list card-grid card-grid--even" role="list" aria-busy={items.refreshing || undefined}>
              {shown.map(renderRow)}
            </ul>
          )}
        </section>
      )}

      {ready && removed.length > 0 && (
        <StockRemovedSection count={removed.length} open={removedOpen} onToggle={() => setRemovedOpen(!removedOpen)}>
          <ul className="stock-page__list card-grid card-grid--even" role="list">
            {removed.map(renderRow)}
          </ul>
        </StockRemovedSection>
      )}

      {sheet && (
        <Sheet
          title={
            {
              form: sheet.item ? content.form.titleEdit : content.form.titleNew,
              restock: content.restockForm.title(sheet.item?.name),
              correct: content.correctForm.title(sheet.item?.name),
              inform: content.correctForm.informTitle(sheet.item?.name),
              history: content.historyDialog.title(sheet.item?.name),
            }[sheet.kind]
          }
          onClose={() => setSheet(null)}
          focusFirstField={sheet.kind !== 'history'}
        >
          {sheet.kind === 'form' && (
            <StockItemForm item={sheet.item} removed={removed} withMoney={withMoney} onSaved={onFormSaved} onGone={onGone} />
          )}
          {sheet.kind === 'restock' && (
            <StockRestockForm item={sheet.item} withMoney={withMoney} onDone={onRestocked} onInactive={onInactive} onGone={onGone} />
          )}
          {(sheet.kind === 'correct' || sheet.kind === 'inform') && (
            <StockCorrectForm
              item={sheet.item}
              inform={sheet.kind === 'inform'}
              onDone={onCorrected}
              onChanged={onQuantityChanged}
              onInactive={onInactive}
              onGone={onGone}
            />
          )}
          {sheet.kind === 'history' && <StockHistory item={sheet.item} />}
        </Sheet>
      )}

      {removing && (
        <ConfirmDialog
          hard
          title={content.removeDialog.title(removing.name)}
          text={removeText(removing)}
          confirmLabel={content.removeDialog.confirm}
          busyLabel={content.removeDialog.busy}
          busy={removeState.busy}
          error={removeState.error}
          offline={!online}
          onConfirm={confirmRemove}
          onClose={() => setRemoving(null)}
        />
      )}
    </div>
  )
}
