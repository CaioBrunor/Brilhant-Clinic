import { Link } from 'react-router'
import { clinic } from '../../content/clinic.js'
import { sectionLinks } from '../../content/navigation.js'
import './Footer.css'

/*
 * Dados legais (razão social, CNPJ, responsável técnico e CRO) entram aqui
 * quando a clínica fornecer. Não preencher com suposições.
 */
const CURRENT_YEAR = new Date().getFullYear()

export function Footer() {
  return (
    <footer className="site-footer" data-surface="dark">
      <div className="container site-footer__inner">
        <nav aria-label="Rodapé">
          <ul className="site-footer__links" role="list">
            {sectionLinks.map((link) => (
              <li key={link.id}>
                <Link className="site-footer__link" to={link.to}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="site-footer__legal">
          © {CURRENT_YEAR} {clinic.name}. {clinic.specialties}.
        </p>
      </div>
    </footer>
  )
}
