import { LogOut } from 'lucide-react'
import { NavLink } from 'react-router'
import { accountDestination, navigationContent } from '../../content/navigation.js'
import { staffPhotoUrl } from '../../services/adminApi.js'
import { Avatar } from '../Avatar/Avatar.jsx'
import { Brand } from '../Brand/Brand.jsx'
import { Button } from '../Button/Button.jsx'
import { ThemeSwitch } from '../ThemeSwitch/ThemeSwitch.jsx'
import './AppBar.css'

/**
 * Barra de topo de vidro (docs/design-painel-administrativo.md, 0.9): a marca à esquerda e as
 * ações à direita, na ordem "Sair", botão de tema e avatar. "Sair" fica sempre à vista (o computador ou o
 * celular da recepção pode ser compartilhado); a partir de 701 px, o avatar (a foto de perfil, ou a
 * inicial) leva a "Minha conta" (abaixo disso, "Minha conta" está na folha "Mais"). O botão de tema
 * fica ao lado do perfil em todas as larguras. Sem `onSignOut` (a sessão ainda carrega), só a marca.
 */
export function AppBar({ staff, onSignOut, signingOut = false, showAccount = false }) {
  return (
    <header className="topbar">
      <Brand />
      {onSignOut && (
        <div className="topbar__actions">
          <Button
            className="topbar__signout"
            icon={LogOut}
            busy={signingOut}
            busyLabel={navigationContent.signingOut}
            onClick={onSignOut}
          >
            {navigationContent.signOut}
          </Button>
          <ThemeSwitch />
          {showAccount && (
            <NavLink
              className="topbar__avatar"
              to={accountDestination.to}
              aria-label={accountDestination.label}
              title={accountDestination.label}
            >
              <Avatar name={staff.name} photoUrl={staffPhotoUrl(staff.id, staff.photoVersion)} size="sm" />
            </NavLink>
          )}
        </div>
      )}
    </header>
  )
}
