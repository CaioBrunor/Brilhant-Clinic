import { Ellipsis } from 'lucide-react'
import { useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import { accountDestination, destinations, navigationContent } from '../../content/navigation.js'
import { useArrowNavigation } from '../../hooks/useArrowNavigation.js'
import { navigationIcons } from '../../layouts/navigationIcons.js'
import { allowedDestinations } from '../../utils/permissions.js'
import { MoreSheet } from '../MoreSheet/MoreSheet.jsx'
import { PendingBadge } from '../PendingBadge/PendingBadge.jsx'
import './Dock.css'

/**
 * Atalhos de navegação (docs/design-painel-administrativo.md, 0.9): Agenda, Pedidos, Nova e
 * Números. Tem duas apresentações do mesmo componente: o dock em pílula (a partir de 701 px) e a
 * barra segmentada do celular (até 700 px). `showMore` põe o botão "Mais" no fim (de 701 a 1050 px
 * e no celular; a partir de 1051 px o trilho já tem todos os destinos). "Mais" abre a folha com os
 * destinos que não são atalho, "Minha conta" e "Sair". O rótulo "Números" é só do atalho
 * ("Indicadores" não cabe); a tela continua se chamando Indicadores.
 */
export function Dock({ permissions, variant = 'dock', showMore = false, onSignOut, signingOut = false }) {
  const [moreOpen, setMoreOpen] = useState(false)
  const ref = useRef(null)
  useArrowNavigation(ref, 'horizontal')
  const { pathname } = useLocation()
  const allowed = allowedDestinations(destinations, permissions)
  const shortcuts = allowed.filter((destination) => destination.tab)
  const moreDestinations = [...allowed.filter((destination) => !destination.tab), accountDestination]
  const currentInMore = moreDestinations.find((destination) => destination.to === pathname)
  const className = variant === 'segmented' ? 'dock--segmented' : 'dock'

  return (
    <>
      <nav ref={ref} className={className} aria-label={navigationContent.shortcuts}>
        <ul className="dock__list" role="list">
          {shortcuts.map((destination) => {
            const Icon = navigationIcons[destination.id]

            return (
              <li key={destination.id}>
                <NavLink className="dock__item" to={destination.to}>
                  <Icon className="dock__icon" aria-hidden="true" strokeWidth={1.7} />
                  <span className="dock__label">{destination.tab}</span>
                  {/* Sem o "Mais" o trilho está na tela e já lê o contador: o do dock fica mudo para não ser lido duas vezes. */}
                  {destination.id === 'requests' && <PendingBadge silent={!showMore} />}
                </NavLink>
              </li>
            )
          })}
          {showMore && (
            <li>
              <button
                type="button"
                className="dock__item"
                data-current={currentInMore ? 'true' : undefined}
                aria-haspopup="dialog"
                aria-expanded={moreOpen}
                onClick={() => setMoreOpen(true)}
              >
                <Ellipsis className="dock__icon" aria-hidden="true" strokeWidth={1.7} />
                <span className="dock__label">
                  {navigationContent.more}
                  {currentInMore && (
                    <span className="visually-hidden">{navigationContent.moreCurrent(currentInMore.label)}</span>
                  )}
                </span>
              </button>
            </li>
          )}
        </ul>
      </nav>

      {moreOpen && (
        <MoreSheet
          destinations={moreDestinations}
          onNavigate={() => setMoreOpen(false)}
          onClose={() => setMoreOpen(false)}
          onSignOut={onSignOut}
          signingOut={signingOut}
        />
      )}
    </>
  )
}
