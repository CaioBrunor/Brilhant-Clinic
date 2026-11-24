import { CalendarDays, X } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { accountLinks, routes, sectionLinks } from '../../content/navigation.js'
import { useAuth } from '../../contexts/useAuth.js'
import { Brand } from '../Brand/Brand.jsx'
import { Button } from '../Button/Button.jsx'
import './MobileMenu.css'

/**
 * Menu de tela cheia, aberto pelo hambúrguer do cabeçalho em qualquer largura. Usa
 * <dialog> modal: o navegador cuida de prender o foco, fechar com Esc e devolver o foco
 * ao botão do menu.
 */
export function MobileMenu({ id, open, onClose }) {
  const dialogRef = useRef(null)
  const { status } = useAuth()

  // Enquanto a sessão carrega não há item, para ele não trocar de texto na frente da pessoa.
  const accountLink = status === 'loading' ? null : accountLinks[status]

  useEffect(() => {
    const dialog = dialogRef.current

    if (open && !dialog.open) {
      dialog.showModal()
    } else if (!open && dialog.open) {
      dialog.close()
    }
  }, [open])

  return (
    <dialog
      ref={dialogRef}
      id={id}
      className="mobile-menu"
      aria-label="Menu"
      data-surface="dark"
      onClose={onClose}
    >
      <div className="container mobile-menu__bar">
        <Brand onClick={onClose} />
        <button className="mobile-menu__close" type="button" onClick={onClose}>
          <X aria-hidden="true" strokeWidth={1.5} />
          <span className="visually-hidden">Fechar menu</span>
        </button>
      </div>

      <nav className="container mobile-menu__nav" aria-label="Menu principal">
        <ul className="mobile-menu__list" role="list">
          {sectionLinks.map((link) => (
            <li key={link.id}>
              <Link className="mobile-menu__link" to={link.to} onClick={onClose}>
                {link.label}
              </Link>
            </li>
          ))}
          {accountLink && (
            <li>
              <Link className="mobile-menu__link" to={accountLink.to} onClick={onClose}>
                {accountLink.label}
              </Link>
            </li>
          )}
        </ul>
      </nav>

      <div className="container mobile-menu__footer">
        <Button to={routes.scheduling} variant="solid" icon={CalendarDays} onClick={onClose}>
          Agendar Consulta
        </Button>
      </div>
    </dialog>
  )
}
