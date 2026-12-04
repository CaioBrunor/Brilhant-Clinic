import { auditContent } from '../../content/audit.js'
import { useMediaQuery } from '../../hooks/useMediaQuery.js'
import { formatDateTime } from '../../utils/clinicDate.js'
import { describeAuditEvent } from '../../utils/audit.js'
import './AuditList.css'

const content = auditContent

/**
 * As ações registradas (docs/design-painel-administrativo.md, 7.13). Desktop: tabela (Data e hora,
 * Quem, Ação, Detalhe). Celular: uma linha por ação, com a ação em destaque, "Quem · data e hora" e
 * o detalhe abaixo. Os textos vêm de `describeAuditEvent`: ação em texto de equipe, nunca o código
 * interno, e só os detalhes que a tela conhece.
 */
export function AuditList({ events }) {
  const desktop = useMediaQuery('(min-width: 64rem)')
  const rows = events.map((event) => ({ id: event.id, when: formatDateTime(event.createdAt), ...describeAuditEvent(event) }))

  if (desktop) {
    return (
      <table className="audit-list__table" aria-label={content.tableLabel}>
        <colgroup>
          <col className="audit-list__col-when" />
          <col className="audit-list__col-who" />
          <col />
          <col />
        </colgroup>
        <thead>
          <tr>
            <th scope="col">{content.columns.when}</th>
            <th scope="col">{content.columns.who}</th>
            <th scope="col">{content.columns.action}</th>
            <th scope="col">{content.columns.detail}</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id}>
              <td className="audit-list__when">{row.when}</td>
              <td>{row.who}</td>
              <td className="audit-list__action">{row.action}</td>
              <td>{row.detail}</td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  return (
    <ul className="audit-list__rows" role="list" aria-label={content.tableLabel}>
      {rows.map((row) => (
        <li key={row.id} className="audit-list__row">
          <p className="audit-list__action">{row.action}</p>
          <p className="audit-list__meta">
            {row.who} · {row.when}
          </p>
          {row.detail && <p className="audit-list__detail">{row.detail}</p>}
        </li>
      ))}
    </ul>
  )
}
