import { useRef } from 'react'
import { NavLink } from 'react-router'
import { destinations, navigationContent } from '../../content/navigation.js'
import { useArrowNavigation } from '../../hooks/useArrowNavigation.js'
import { navigationIcons } from '../../layouts/navigationIcons.js'
import { allowedDestinations } from '../../utils/permissions.js'
import { PendingBadge } from '../PendingBadge/PendingBadge.jsx'
import './Rail.css'

/**
 * Trilho de ícones (a partir de 1051 px; docs/design-painel-administrativo.md, 0.9): o mapa
 * completo, com todos os destinos que a pessoa pode abrir, nos dois grupos de sempre (um filete
 * entre eles). "Minha conta" é o avatar da barra de topo. O nome de cada item é um texto oculto
 * (e não `aria-label`), para o contador de pendências entrar no nome. Os destinos vêm da lista de
 * permissões; esconder um item não é o controle de acesso, a API confere de novo.
 */
export function Rail({ permissions }) {
  const ref = useRef(null)
  useArrowNavigation(ref, 'vertical')
  const visible = allowedDestinations(destinations, permissions)
  const groups = [1, 2].map((group) => visible.filter((destination) => destination.group === group))

  return (
    <nav ref={ref} className="rail" aria-label={navigationContent.main}>
      {groups
        .filter((group) => group.length > 0)
        .map((group) => (
          <ul key={group[0].id} className="rail__group" role="list">
            {group.map((destination) => {
              const Icon = navigationIcons[destination.id]

              return (
                <li key={destination.id}>
                  <NavLink className="rail__link" to={destination.to} title={destination.label}>
                    <Icon className="rail__icon" aria-hidden="true" strokeWidth={1.7} />
                    <span className="visually-hidden">{destination.label}</span>
                    {destination.id === 'requests' && <PendingBadge />}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        ))}
    </nav>
  )
}
