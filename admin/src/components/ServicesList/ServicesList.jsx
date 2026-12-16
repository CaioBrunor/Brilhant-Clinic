import { Pencil } from 'lucide-react'
import { settingsContent } from '../../content/settings.js'
import { useMediaQuery } from '../../hooks/useMediaQuery.js'
import { SERVICES_TABLE_QUERY } from '../../layouts/shellQueries.js'
import { formatDuration } from '../../utils/duration.js'
import { formatMoney } from '../../utils/money.js'
import { categoryLabel } from '../../utils/settings.js'
import { Button } from '../Button/Button.jsx'
import './ServicesList.css'

const content = settingsContent.services

// Procedimento que cobra por região mostra "Por região · 5 regiões" no lugar do preço único.
function priceText({ priceCents, faceRegions = [] }) {
  const enabled = faceRegions.filter((region) => region.enabled)

  if (enabled.length > 0) {
    return content.perRegion(enabled.length, enabled.every((region) => region.priceCents === null))
  }

  return priceCents === null ? settingsContent.noPrice : formatMoney(priceCents)
}

function EditButton({ service, disabled, onEdit }) {
  return (
    <Button variant="ghost" icon={Pencil} disabled={disabled} aria-label={content.editLabel(service.name)} onClick={() => onEdit(service)}>
      {content.edit}
    </Button>
  )
}

/**
 * Os procedimentos (docs/design-painel-administrativo.md, 7.12 e 16.4). De 1024 a 1247 px: tabela (Nome,
 * Categoria, Duração, Preço, Ativo, "Editar"). Nas outras larguras: uma linha por procedimento (nome,
 * "1 hora · a confirmar com a clínica" e "Editar"), na grade de cartões. Preço vazio é dito por extenso, nunca como zero. O estado "Ativo" é
 * dito por texto, não só por cor.
 */
export function ServicesList({ services, disabled, onEdit }) {
  const table = useMediaQuery(SERVICES_TABLE_QUERY)

  if (table) {
    return (
      <table className="services-list__table" aria-label={content.tableLabel}>
        <thead>
          <tr>
            <th scope="col">{content.columns.name}</th>
            <th scope="col">{content.columns.category}</th>
            <th scope="col">{content.columns.duration}</th>
            <th scope="col">{content.columns.price}</th>
            <th scope="col">{content.columns.active}</th>
            <th scope="col">{content.columns.actions}</th>
          </tr>
        </thead>
        <tbody>
          {services.map((service) => (
            <tr key={service.id}>
              <th scope="row" className="services-list__name">
                {service.name}
              </th>
              <td>{categoryLabel(service.category)}</td>
              <td>{formatDuration(service.durationMinutes)}</td>
              <td>{priceText(service)}</td>
              <td>{service.active ? content.active : content.inactive}</td>
              <td>
                <EditButton service={service} disabled={disabled} onEdit={onEdit} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    )
  }

  return (
    <ul className="services-list__rows card-grid card-grid--even" role="list">
      {services.map((service) => (
        <li key={service.id} className="services-list__row">
          <div className="services-list__head">
            <h3 className="services-list__title">{service.name}</h3>
            <EditButton service={service} disabled={disabled} onEdit={onEdit} />
          </div>
          <p className="services-list__meta">
            {formatDuration(service.durationMinutes)} · {priceText(service)}
          </p>
          {!service.active && <p className="services-list__meta">{content.inactiveTag}</p>}
        </li>
      ))}
    </ul>
  )
}
