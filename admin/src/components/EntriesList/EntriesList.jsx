import { Pencil, Trash2 } from 'lucide-react'
import { financeContent, incomeContent } from '../../content/finance.js'
import { useMediaQuery } from '../../hooks/useMediaQuery.js'
import { formatDayMonth } from '../../utils/clinicDate.js'
import { formatMoney } from '../../utils/money.js'
import { Button } from '../Button/Button.jsx'
import { KindChip } from '../KindChip/KindChip.jsx'
import './EntriesList.css'

const content = financeContent.entries

// "+ R$ 150,00" (ganho) e "− R$ 80,00" (gasto, com o sinal de menos de verdade).
const signedAmount = ({ kind, amountCents }) => `${kind === 'INCOME' ? '+' : '−'} ${formatMoney(amountCents)}`

// O que a pessoa lê como nome do lançamento (e o que vai nos rótulos dos botões).
const labelOf = (entry) =>
  entry.appointment
    ? content.appointmentIncome(entry.appointment.serviceName)
    : entry.description || entry.category || content.noDescription

function Description({ entry }) {
  return (
    <>
      <span className="entries-list__label">{labelOf(entry)}</span>
      {!entry.appointment && entry.description && entry.category && (
        <span className="entries-list__meta">{entry.category}</span>
      )}
      {entry.fixedExpense && (
        <span className="entries-list__meta">{content.enteredAlone(entry.fixedExpense.dayOfMonth)}</span>
      )}
      {entry.marketing && <span className="entries-list__tag">{content.marketing}</span>}
    </>
  )
}

// `opening`: quem pediu a abertura de um diálogo ({ action, id }); o botão dele fica "Abrindo…".
function Actions({ entry, online, opening, editableFixedIds, onPrepare, onEdit, onDelete, onFixValue, onEditFixed }) {
  const busy = (action) => opening?.action === action && opening.id === entry.id

  if (entry.fixedExpense) {
    // Lançamento de um gasto fixo: não se corrige nem se apaga um mês só. Muda-se o gasto fixo (do mês atual
    // em diante); se ele já foi encerrado, não há o que editar.
    return editableFixedIds.has(entry.fixedExpense.id) ? (
      <Button
        variant="ghost"
        icon={Pencil}
        disabled={!online}
        busy={busy('editFixed')}
        busyLabel={incomeContent.opening}
        aria-label={content.editFixedLabel(labelOf(entry))}
        onClick={() => onEditFixed(entry)}
        onPointerEnter={() => onPrepare?.('editFixed')}
        onFocus={() => onPrepare?.('editFixed')}
      >
        {content.editFixed}
      </Button>
    ) : null
  }

  if (entry.appointment) {
    // Ganho de consulta: o valor se corrige na consulta; não se edita nem se apaga aqui.
    return (
      <Button
        variant="ghost"
        disabled={!online}
        busy={busy('fix')}
        busyLabel={incomeContent.opening}
        aria-label={content.fixValueLabel(entry.appointment.patientName)}
        onClick={() => onFixValue(entry)}
        onPointerEnter={() => onPrepare?.('fix')}
        onFocus={() => onPrepare?.('fix')}
      >
        {content.fixValue}
      </Button>
    )
  }

  return (
    <div className="entries-list__actions">
      <Button
        variant="ghost"
        icon={Pencil}
        disabled={!online}
        busy={busy('edit')}
        busyLabel={incomeContent.opening}
        aria-label={content.editLabel(labelOf(entry))}
        onClick={() => onEdit(entry)}
        onPointerEnter={() => onPrepare?.('edit')}
        onFocus={() => onPrepare?.('edit')}
      >
        {content.edit}
      </Button>
      <Button
        variant="alert"
        icon={Trash2}
        disabled={!online}
        aria-label={content.deleteLabel(labelOf(entry))}
        onClick={() => onDelete(entry)}
      >
        {content.delete}
      </Button>
    </div>
  )
}

/**
 * Os lançamentos do mês (docs/design-painel-administrativo.md, 7.10). Desktop: tabela (Data,
 * Descrição, Tipo, Valor à direita em algarismos tabulares, Ações). Celular: uma linha por
 * lançamento, com data e descrição em cima, o valor à direita e as ações embaixo. O tipo é dito
 * por chip (ícone e texto: Ganho, Gasto fixo ou Gasto variável) e o valor leva "+" ou "−". Lançamento
 * manual: Editar e Apagar. Ganho de consulta: só "Corrigir valor". Gasto que entrou sozinho (de um gasto
 * fixo): "Entrou sozinho · todo dia 5" e só "Editar gasto fixo" (se o gasto fixo ainda está em vigor, ou
 * seja, está em `editableFixedIds`). Os textos digitados são mostrados como texto.
 */
export function EntriesList({
  entries,
  online,
  opening,
  editableFixedIds = new Set(),
  onPrepare,
  onEdit,
  onDelete,
  onFixValue,
  onEditFixed,
}) {
  const desktop = useMediaQuery('(min-width: 64rem)')
  const actions = { online, opening, editableFixedIds, onPrepare, onEdit, onDelete, onFixValue, onEditFixed }

  if (desktop) {
    return (
      <table className="entries-list__table" aria-label={content.tableLabel}>
        <colgroup>
          <col className="entries-list__col-date" />
          <col />
          <col className="entries-list__col-kind" />
          <col className="entries-list__col-amount" />
          <col className="entries-list__col-actions" />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">{content.columns.date}</th>
            <th scope="col">{content.columns.description}</th>
            <th scope="col">{content.columns.kind}</th>
            <th scope="col" className="entries-list__amount">
              {content.columns.amount}
            </th>
            <th scope="col">{content.columns.actions}</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => (
            <tr key={entry.id}>
              <td className="entries-list__date">{formatDayMonth(entry.occurredOn)}</td>
              <td>
                <Description entry={entry} />
              </td>
              <td>
                <KindChip kind={entry.kind} recurring={Boolean(entry.fixedExpense)} />
              </td>
              <td className="entries-list__amount">{signedAmount(entry)}</td>
              <td>
                <Actions entry={entry} {...actions} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  return (
    <ul className="entries-list__rows" role="list">
      {entries.map((entry) => (
        <li key={entry.id} className="entries-list__row">
          <div className="entries-list__top">
            <span className="entries-list__date">{formatDayMonth(entry.occurredOn)}</span>
            <KindChip kind={entry.kind} recurring={Boolean(entry.fixedExpense)} />
          </div>
          <div className="entries-list__middle">
            <p className="entries-list__description">
              <Description entry={entry} />
            </p>
            <p className="entries-list__amount">{signedAmount(entry)}</p>
          </div>
          <Actions entry={entry} {...actions} />
        </li>
      ))}
    </ul>
  )
}
