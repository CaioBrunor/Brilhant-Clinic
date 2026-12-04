import { useOutlet } from 'react-router'
import { AppBar } from '../components/AppBar/AppBar.jsx'
import { Dock } from '../components/Dock/Dock.jsx'
import { Notice } from '../components/Notice/Notice.jsx'
import { Rail } from '../components/Rail/Rail.jsx'
import { ShellSkeleton } from '../components/ShellSkeleton/ShellSkeleton.jsx'
import { WelcomeNotice } from '../components/WelcomeNotice/WelcomeNotice.jsx'
import { appContent } from '../content/app.js'
import { usePendingCount } from '../contexts/usePendingCount.js'
import { useStaffAuth } from '../contexts/useStaffAuth.js'
import { useMediaQuery } from '../hooks/useMediaQuery.js'
import { useSignOut } from '../hooks/useSignOut.js'
import { DOCK_QUERY, RAIL_QUERY } from './shellQueries.js'
import { AdminFrame } from './AdminFrame.jsx'

function Layout({ children }) {
  const { staff, permissions } = useStaffAuth()
  const { announcement } = usePendingCount()
  const railVisible = useMediaQuery(RAIL_QUERY)
  const dockVisible = useMediaQuery(DOCK_QUERY)
  const { signOut, signingOut, failed: signOutFailed } = useSignOut()
  // O trilho já tem todos os destinos: o "Mais" só existe sem ele.
  const dock = (variant) => (
    <Dock
      permissions={permissions}
      variant={variant}
      showMore={!railVisible}
      onSignOut={signOut}
      signingOut={signingOut}
    />
  )

  return (
    <AdminFrame
      // Anúncio para leitor de tela: só quando o número de pendências AUMENTA.
      announcement={announcement}
      // No celular a barra de atalhos é o primeiro filho da área principal: pular leva ao título, depois dela.
      skipTo={dockVisible ? '#conteudo' : '#titulo'}
      topbar={<AppBar staff={staff} onSignOut={signOut} signingOut={signingOut} showAccount={dockVisible} />}
      rail={railVisible ? <Rail permissions={permissions} /> : null}
      segmented={dockVisible ? null : dock('segmented')}
      dock={dockVisible ? dock('dock') : null}
    >
      <WelcomeNotice />
      {signOutFailed && <Notice tone="error">{appContent.leaving.failed}</Notice>}
      {children}
    </AdminFrame>
  )
}

/**
 * Estrutura das telas privadas (docs/design-painel-administrativo.md, 0.8): barra de topo, trilho,
 * área principal e dock. É a rota da casca e também o `HydrateFallback` dela: enquanto o pacote da
 * tela carrega não há tela (`useOutlet()` vem vazio) e a casca mostra um esqueleto no lugar. Como é o
 * mesmo componente nos dois papéis, a casca não é remontada quando a tela chega. A sessão já chegou
 * (RequireStaff só abre a rota com ela), então o menu é o da pessoa: nunca mostra um item que a
 * permissão dela não dá. O contador de pendências vem do `PendingCountProvider` de RequireStaff.
 */
export function AdminLayout() {
  const outlet = useOutlet()

  return <Layout>{outlet ?? <ShellSkeleton label={appContent.pageStates.loadingPage} />}</Layout>
}
