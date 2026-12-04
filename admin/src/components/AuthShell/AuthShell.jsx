import emblem from '../../assets/brand/emblem.webp'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { ThemeSwitch } from '../ThemeSwitch/ThemeSwitch.jsx'
import './AuthShell.css'

/**
 * Moldura de Entrar e Primeiro acesso (docs/design-painel-administrativo.md, 0.10, I): o fundo
 * claro com as manchas de luz âmbar e champagne e, no centro, o cartão de vidro. Sem foto nem
 * painel lateral, nem no desktop. O botão de tema fica no canto, depois do cartão no HTML (17.8). `title` (opcional) é o `h1` do cartão; sem ele, a tela traz o próprio `h1`
 * (o Primeiro acesso troca de título a cada passo). `wide`: cartão de 30 rem em vez de 26.
 */
export function AuthShell({ pageTitle, title, wide = false, children }) {
  useDocumentTitle(pageTitle)

  return (
    <div className="auth-shell" data-surface="glass">
      <main id="conteudo" className={wide ? 'auth-shell__card auth-shell__card--wide' : 'auth-shell__card'} data-surface="glass">
        <span className="auth-shell__mark">
          <img className="auth-shell__emblem" src={emblem} alt="" width="26" height="40" />
        </span>
        {title && <h1 className="auth-shell__title">{title}</h1>}
        {children}
      </main>
      <div className="auth-shell__theme">
        <ThemeSwitch />
      </div>
    </div>
  )
}
