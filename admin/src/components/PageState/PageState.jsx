import { PageHeading } from '../PageHeading/PageHeading.jsx'
import './PageState.css'

/**
 * Bloco central de uma tela sem conteúdo para mostrar: sem permissão, página inexistente,
 * tela ainda indisponível (docs/design-painel-administrativo.md, 6.16). Fica dentro da área de
 * conteúdo, nunca em tela cheia nova. Nada aqui busca dados na API.
 */
export function PageState({ icon: Icon, title, text, children }) {
  return (
    <section className="page-state">
      <Icon className="page-state__icon" aria-hidden="true" strokeWidth={1.5} />
      <PageHeading>{title}</PageHeading>
      {text && <p className="page-state__text">{text}</p>}
      {children}
    </section>
  )
}
