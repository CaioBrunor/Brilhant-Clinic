import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { About } from './sections/About/About.jsx'
import { Contact } from './sections/Contact/Contact.jsx'
import { Hero } from './sections/Hero/Hero.jsx'
import { Procedures } from './sections/Procedures/Procedures.jsx'

/**
 * Página inicial: hero, sobre a clínica (com o comparador de antes e depois),
 * procedimentos e contato. A ordem segue o CLAUDE.md, seção 3.1.
 */
export function LandingPage() {
  useDocumentTitle()

  return (
    <>
      <Hero />
      <About />
      <Procedures />
      <Contact />
    </>
  )
}
