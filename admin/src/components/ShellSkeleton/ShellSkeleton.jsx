import { useMediaQuery } from '../../hooks/useMediaQuery.js'
import { AdminFrame } from '../../layouts/AdminFrame.jsx'
import { DOCK_QUERY, RAIL_QUERY } from '../../layouts/shellQueries.js'
import { appContent } from '../../content/app.js'
import { AppBar } from '../AppBar/AppBar.jsx'
import '../AuthShell/AuthShell.css'
import './ShellSkeleton.css'

/**
 * Esqueleto da tela (docs/design-painel-administrativo.md, 0.16): uma linha, um título e três
 * painéis, com a forma de uma tela comum. É decorativo (`aria-hidden`); quem usa leitor de tela
 * ouve o `label` (um `<output>` oculto). Sem o atraso de 150 ms do `Skeleton`: a casca já está
 * pintada e o vazio dentro dela não deve piscar.
 */
export function ShellSkeleton({ label }) {
  return (
    <div className="shell-skeleton">
      <output className="visually-hidden">{label}</output>
      <div className="shell-skeleton__body" aria-hidden="true">
        <span className="shell-skeleton__line shell-skeleton__line--small" />
        <span className="shell-skeleton__line shell-skeleton__line--title" />
        <span className="shell-skeleton__panel" />
        <span className="shell-skeleton__panel" />
        <span className="shell-skeleton__panel shell-skeleton__panel--short" />
      </div>
    </div>
  )
}

/**
 * Casca neutra, para enquanto a sessão carrega (`/auth/me`): ainda não se sabe quem é a pessoa,
 * então não há item de menu, nem "Sair", nem nome. O trilho e o dock aparecem só como silhuetas
 * (`aria-hidden`), sem links. Quando a sessão chega, a casca real ocupa o lugar.
 */
export function NeutralShell({ label }) {
  const railVisible = useMediaQuery(RAIL_QUERY)
  const dockVisible = useMediaQuery(DOCK_QUERY)

  return (
    <AdminFrame
      topbar={<AppBar />}
      rail={railVisible ? <div className="rail rail--ghost" aria-hidden="true" /> : null}
      segmented={dockVisible ? null : <div className="dock--segmented dock--ghost" aria-hidden="true" />}
      dock={dockVisible ? <div className="dock dock--ghost" aria-hidden="true" /> : null}
    >
      <ShellSkeleton label={label} />
    </AdminFrame>
  )
}

/**
 * Entrar e Primeiro acesso enquanto o pacote da tela carrega: o fundo e o cartão de vidro, só com
 * silhuetas dentro. Evita a tela em branco no celular lento; nada aqui depende da sessão.
 */
export function AuthSkeleton() {
  return (
    <div className="auth-shell" data-surface="glass">
      <div className="auth-shell__card">
        <output className="visually-hidden">{appContent.pageStates.loadingPage}</output>
        <div className="shell-skeleton__body auth-skeleton" aria-hidden="true">
          <span className="shell-skeleton__line shell-skeleton__line--title" />
          <span className="shell-skeleton__panel shell-skeleton__panel--short" />
          <span className="shell-skeleton__panel shell-skeleton__panel--short" />
        </div>
      </div>
    </div>
  )
}
