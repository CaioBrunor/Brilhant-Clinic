import { CalendarDays } from 'lucide-react'
import { useRef } from 'react'
import { Link } from 'react-router'
import { Button } from '../../../../components/Button/Button.jsx'
import { routes, sectionPath } from '../../../../content/navigation.js'
import { HeroFigure } from './HeroFigure.jsx'
import './Hero.css'

/* Atalhos numerados da coluna direita: levam às seções da página, na ordem. */
const INDEX_LINKS = [
  { number: '01', to: sectionPath('sobre'), label: 'Ir para Sobre a clínica' },
  { number: '02', to: sectionPath('procedimentos'), label: 'Ir para Procedimentos' },
  { number: '03', to: sectionPath('contato'), label: 'Ir para Contato' },
]

export function Hero() {
  const raysRef = useRef(null)
  const ctaRef = useRef(null)

  return (
    <section
      id="inicio"
      className="hero"
      data-surface="dark"
      data-spotlight="strong"
      aria-labelledby="hero-titulo"
      tabIndex={-1}
    >
      <div className="hero__backdrop" aria-hidden="true">
        <div className="hero__rays" ref={raysRef}>
          <div className="hero__rays-layer hero__rays-layer--a" />
          <div className="hero__rays-layer hero__rays-layer--b" />
        </div>
        <div className="hero__haze" />
      </div>

      <HeroFigure raysRef={raysRef} shineRef={ctaRef} />
      <div className="hero__scrim" aria-hidden="true" />

      <div className="hero__stage">
        <div className="hero__content">
          <p className="hero__eyebrow">
            <span>Odontologia e</span> <span>harmonização facial</span>
          </p>

          {/* O nome acessível é "Brilhant Clinic": as linhas visuais ficam ocultas aos leitores de tela. */}
          <h1 id="hero-titulo" className="hero__title">
            <span className="visually-hidden">Brilhant Clinic</span>
            <svg
              className="hero__orbit"
              viewBox="0 0 640 260"
              preserveAspectRatio="none"
              aria-hidden="true"
              focusable="false"
            >
              <ellipse
                cx="320"
                cy="130"
                rx="318"
                ry="86"
                transform="rotate(8 320 130)"
                pathLength="1"
              />
            </svg>
            <span className="hero__title-line hero__title-line--first" aria-hidden="true">
              <span className="hero__title-text">Brilhant</span>
            </span>
            <span className="hero__title-line hero__title-line--second" aria-hidden="true">
              <span className="hero__title-text">Clinic</span>
            </span>
            <svg
              className="hero__spark"
              viewBox="0 0 24 24"
              aria-hidden="true"
              focusable="false"
            >
              <path d="M12 0C12.7 6.6 17.4 11.3 24 12C17.4 12.7 12.7 17.4 12 24C11.3 17.4 6.6 12.7 0 12C6.6 11.3 11.3 6.6 12 0Z" />
            </svg>
          </h1>

          <p className="hero__lead">
            <span>Sua jornada rumo</span> <span>ao sorriso perfeito</span> <span>começa aqui</span>
          </p>

          <Button ref={ctaRef} className="hero__cta" to={routes.scheduling} icon={CalendarDays}>
            Agendar Consulta
          </Button>
        </div>

        <aside className="hero__aside">
          <nav className="hero__index" aria-label="Seções da página">
            <ol role="list">
              {INDEX_LINKS.map((link) => (
                <li key={link.number}>
                  {/* O nome acessível começa pelo número visível (WCAG 2.5.3, rótulo no nome). */}
                  <Link
                    className="hero__index-link"
                    to={link.to}
                    aria-label={`${link.number}, ${link.label}`}
                  >
                    {link.number}
                  </Link>
                </li>
              ))}
            </ol>
          </nav>

          {/* Três frases. A do meio, sobre sorriso e rosto, entrou no lugar da miniatura de
              rosto de escultura (pedido do usuário em 2026-11-19); as outras duas são trechos
              do texto aprovado da seção Sobre. */}
          <p className="hero__note">Sofisticação, tecnologia e cuidado humano</p>
          <p className="hero__note">Sorriso e rosto pensados juntos</p>
          <p className="hero__note">A essência e a naturalidade de cada rosto</p>
        </aside>
      </div>
    </section>
  )
}
