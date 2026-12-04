import { useId } from 'react'
import './AccountSection.css'

/** Cartão de uma seção de Minha conta: `h2` e o conteúdo (docs/design-painel-administrativo.md, 7.14). */
export function AccountSection({ title, children }) {
  const headingId = useId()

  return (
    <section className="account-section" aria-labelledby={headingId}>
      <h2 id={headingId}>{title}</h2>
      {children}
    </section>
  )
}
