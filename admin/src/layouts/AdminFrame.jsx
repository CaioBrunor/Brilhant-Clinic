import { ConnectionNotice } from '../components/ConnectionNotice/ConnectionNotice.jsx'
import { appContent } from '../content/app.js'

/**
 * Moldura da casca (docs/design-painel-administrativo.md, 0.8): fundo, "Pular para o conteúdo",
 * barra de topo, trilho e a área principal, com a barra segmentada no começo e o dock no fim dela.
 * Quem monta a moldura escolhe o que entra em cada vaga; a sessão carregando usa vagas vazias.
 * `skipTo`: o destino de "Pular para o conteúdo" (o título da tela, quando a barra de atalhos vem antes dele).
 */
export function AdminFrame({
  topbar,
  rail = null,
  segmented = null,
  dock = null,
  announcement = '',
  skipTo = '#conteudo',
  children,
}) {
  return (
    <div className="admin-layout" data-surface="glass">
      <a className="skip-link" href={skipTo}>
        {appContent.skipLink}
      </a>
      <ConnectionNotice />
      <output className="visually-hidden">{announcement}</output>
      <div className="workspace">
        {topbar}
        <div className="workspace__stage">
          {rail}
          <main id="conteudo" className="admin-layout__main">
            {segmented}
            {children}
            {dock}
          </main>
        </div>
      </div>
    </div>
  )
}
