import './MessagePage.css'

/** Página simples de aviso: um título, um texto curto e as ações possíveis. */
export function MessagePage({ title, actions, children }) {
  return (
    <section className="message-page" data-surface="dark" aria-labelledby="message-page-title">
      <div className="container message-page__inner">
        <h1 id="message-page-title" className="message-page__title">
          {title}
        </h1>
        <div className="message-page__body">{children}</div>
        {actions && <div className="message-page__actions">{actions}</div>}
      </div>
    </section>
  )
}
