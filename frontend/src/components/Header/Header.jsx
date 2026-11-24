import { CalendarDays, Menu } from 'lucide-react'
import { useCallback, useId, useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { routes, sectionLinks } from '../../content/navigation.js'
import { useActiveSection } from '../../hooks/useActiveSection.js'
import { useScrolled } from '../../hooks/useScrolled.js'
import { Brand } from '../Brand/Brand.jsx'
import { MobileMenu } from './MobileMenu.jsx'
import './Header.css'

const SECTION_IDS = sectionLinks.map((link) => link.id)

/**
 * Cabeçalho do exemplo1: marca e menu em caixa alta à esquerda, dois ícones à direita
 * (agendar consulta e menu) e uma linha fina por baixo. O ponto e o trecho mais claro da
 * linha seguem a seção visível. O WhatsApp fica em Contato (decisão do usuário em
 * 2026-11-18); o login acontece pelo "Agendar Consulta".
 */
export function Header() {
  const scrolled = useScrolled()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuId = useId()
  const closeMenu = useCallback(() => setMenuOpen(false), [])
  const location = useLocation()
  const activeId = useActiveSection(SECTION_IDS, location.pathname === routes.home)

  const headerClass = scrolled
    ? 'site-header site-header--scrolled'
    : location.pathname === routes.home
      ? 'site-header site-header--over-glow'
      : 'site-header'

  const barRef = useRef(null)
  const linkRefs = useRef({})

  // Posição do indicador (ponto + trecho da linha) sob o item ativo, em px da barra (a largura vai sem unidade, para o scaleX).
  useLayoutEffect(() => {
    const bar = barRef.current
    const link = activeId ? linkRefs.current[activeId] : null
    if (!bar || !link) {
      return undefined
    }

    function place() {
      const barBox = bar.getBoundingClientRect()
      const linkBox = link.getBoundingClientRect()
      bar.style.setProperty('--indicator-x', `${linkBox.left - barBox.left}px`)
      bar.style.setProperty('--indicator-w', String(linkBox.width))
    }

    place()
    window.addEventListener('resize', place)
    // As fontes mudam a largura dos itens quando terminam de carregar.
    document.fonts?.ready.then(place)

    return () => window.removeEventListener('resize', place)
  }, [activeId])

  return (
    <header className={headerClass}>
      <div
        className="site-header__bar"
        ref={barRef}
        data-active={activeId ? 'true' : 'false'}
      >
        <Brand compact />

        <nav className="site-nav" aria-label="Principal">
          <ul className="site-nav__list" role="list">
            {sectionLinks.map((link) => (
              <li key={link.id}>
                <Link
                  className="site-nav__link"
                  to={link.to}
                  aria-current={link.id === activeId ? 'location' : undefined}
                  ref={(element) => {
                    linkRefs.current[link.id] = element
                  }}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <span className="site-nav__dot" aria-hidden="true" />
          <span className="site-nav__indicator" aria-hidden="true" />
        </nav>

        <div className="site-header__actions">
          <Link className="site-header__icon" to={routes.scheduling}>
            <CalendarDays aria-hidden="true" strokeWidth={1.25} />
            <span className="visually-hidden">Agendar Consulta</span>
          </Link>
          <button
            className="site-header__icon"
            type="button"
            aria-haspopup="dialog"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={() => setMenuOpen(true)}
          >
            <Menu aria-hidden="true" strokeWidth={1.25} />
            <span className="visually-hidden">Abrir menu</span>
          </button>
        </div>
      </div>

      <MobileMenu id={menuId} open={menuOpen} onClose={closeMenu} />
    </header>
  )
}
