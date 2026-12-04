import { ChevronRight, LogOut } from 'lucide-react'
import { NavLink } from 'react-router'
import { navigationContent } from '../../content/navigation.js'
import { navigationIcons } from '../../layouts/navigationIcons.js'
import { Button } from '../Button/Button.jsx'
import { Sheet } from '../Sheet/Sheet.jsx'
import './MoreSheet.css'

/**
 * Folha "Mais" do dock e da barra do celular: os destinos que não são atalho, em linhas de 52 px, e o
 * botão "Sair" no fim, separado por um filete.
 */
export function MoreSheet({ destinations, onNavigate, onClose, onSignOut, signingOut }) {
  return (
    <Sheet title={navigationContent.more} onClose={onClose}>
      <ul className="more-sheet__list" role="list">
        {destinations.map((destination) => {
          const Icon = navigationIcons[destination.id]

          return (
            <li key={destination.id}>
              <NavLink className="more-sheet__link" to={destination.to} onClick={onNavigate}>
                <span className="more-sheet__icon-box">
                  <Icon className="more-sheet__icon" aria-hidden="true" strokeWidth={1.7} />
                </span>
                <span className="more-sheet__label">{destination.label}</span>
                <ChevronRight className="more-sheet__chevron" aria-hidden="true" strokeWidth={1.75} />
              </NavLink>
            </li>
          )
        })}
      </ul>
      <div className="more-sheet__footer">
        <Button
          variant="secondary"
          icon={LogOut}
          busy={signingOut}
          busyLabel={navigationContent.signingOut}
          onClick={onSignOut}
        >
          {navigationContent.signOut}
        </Button>
      </div>
    </Sheet>
  )
}
