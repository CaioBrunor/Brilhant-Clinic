import { Building2, CalendarDays, CalendarPlus, History, UserRound } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router'
import { patientNav } from '../content/account.js'
import { routes } from '../content/navigation.js'
import './PatientLayout.css'

const ITEMS = {
  schedule: { to: routes.scheduling, icon: CalendarPlus },
  agenda: { to: routes.account, icon: CalendarDays },
  history: { to: routes.history, icon: History },
  profile: { to: routes.profile, icon: UserRound },
  clinic: { to: routes.clinicInfo, icon: Building2 },
}

/**
 * Estrutura da área do paciente, dentro do <main> do site: barra lateral a partir de `lg` e,
 * no celular, uma faixa de abas rolável no topo do conteúdo. `NavLink` marca o item ativo com
 * aria-current="page"; `end` impede que "Minha agenda" fique ativa nas páginas filhas.
 */
export function PatientLayout() {
  const navRef = useRef(null)
  const { pathname } = useLocation()

  // No celular a faixa rola na horizontal: leva o item ativo para o centro, sem rolar a página.
  useEffect(() => {
    const nav = navRef.current
    const active = nav?.querySelector('[aria-current="page"]')

    if (active) {
      nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2
    }
  }, [pathname])

  return (
    <div className="patient-area" data-surface="dark">
      <div className="patient-area__inner">
        <nav ref={navRef} className="patient-nav" aria-label={patientNav.label}>
          <ul className="patient-nav__list" role="list">
            {patientNav.items.map(({ id, label }) => {
              const { to, icon: Icon } = ITEMS[id]

              return (
                <li key={id}>
                  <NavLink className="patient-nav__link" to={to} end>
                    <Icon className="patient-nav__icon" aria-hidden="true" strokeWidth={1.25} />
                    <span>{label}</span>
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>

        <div className="patient-area__content">
          <Outlet />
        </div>
      </div>
    </div>
  )
}
