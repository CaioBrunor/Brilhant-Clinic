import { schedulingContent, serviceCategoryLabels } from '../../content/scheduling.js'
import './ServicePicker.css'

// Odontologia primeiro, como a API ordena; categoria sem procedimento não aparece.
const CATEGORY_ORDER = Object.keys(serviceCategoryLabels)

// Esqueleto do carregamento: duas categorias, com a mesma quantidade de linhas da lista real.
const SKELETON_GROUPS = [4, 4]

function ServicePickerSkeleton() {
  return (
    <>
      <output className="visually-hidden">{schedulingContent.loading}</output>
      <div className="service-picker skeleton-group" aria-hidden="true">
        {SKELETON_GROUPS.map((rows, group) => (
          <div key={group} className="service-picker__group">
            <span className="skeleton service-picker__skeleton-label" />
            {Array.from({ length: rows }, (_, row) => (
              <span key={row} className="skeleton service-picker__skeleton-row" />
            ))}
          </div>
        ))}
      </div>
    </>
  )
}

/**
 * Escolha do procedimento: só os nomes, agrupados por categoria. São botões de rádio (uma
 * escolha só, setas do teclado percorrem a lista toda), numa lista de linhas: a linha inteira
 * é o alvo, e a marca à esquerda mostra qual está escolhida. Com `services` nulo (carregando),
 * mostra o esqueleto da lista.
 */
export function ServicePicker({ legend, services, value, onChange }) {
  if (!services) {
    return <ServicePickerSkeleton />
  }

  const groups = CATEGORY_ORDER.map((category) => ({
    category,
    items: services.filter((service) => service.category === category),
  })).filter((group) => group.items.length > 0)

  return (
    <fieldset className="service-picker">
      <legend className="visually-hidden">{legend}</legend>
      {groups.map(({ category, items }) => (
        <div key={category} className="service-picker__group">
          <p className="service-picker__category">{serviceCategoryLabels[category]}</p>
          <ul className="service-picker__list" role="list">
            {items.map((service) => (
              <li key={service.id}>
                <label className="service-picker__option">
                  <input
                    className="service-picker__input"
                    type="radio"
                    name="service"
                    value={service.id}
                    checked={value === service.id}
                    onChange={() => onChange(service.id)}
                  />
                  <span className="service-picker__mark" aria-hidden="true" />
                  <span className="service-picker__name">{service.name}</span>
                </label>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </fieldset>
  )
}
