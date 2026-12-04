import { Navigate, Outlet } from 'react-router'
import { Button } from '../components/Button/Button.jsx'
import { Notice } from '../components/Notice/Notice.jsx'
import { NeutralShell } from '../components/ShellSkeleton/ShellSkeleton.jsx'
import { appContent } from '../content/app.js'
import { routes } from '../content/navigation.js'
import { PendingCountProvider } from '../contexts/PendingCountContext.jsx'
import { useStaffAuth } from '../contexts/useStaffAuth.js'
import { useDocumentTitle } from '../hooks/useDocumentTitle.js'
import './RequireStaff.css'

// Sessão carregando: a casca neutra, sem item de menu nem nome (ainda não se sabe quem é a pessoa).
function LoadingSession() {
  useDocumentTitle(appContent.pageStates.loadingSession)

  return <NeutralShell label={appContent.pageStates.loadingSession} />
}

// Existe só quando a sessão não pôde ser verificada: nenhum dado privado aparece aqui.
function SessionUnavailable({ onRetry }) {
  useDocumentTitle(appContent.pageStates.sessionUnavailable)

  return (
    <section className="require-staff" data-surface="glass">
      <div className="require-staff__error">
        <Notice tone="error">{appContent.pageStates.sessionUnavailable}</Notice>
        <Button variant="primary" onClick={onRetry}>
          {appContent.pageStates.retry}
        </Button>
      </div>
    </section>
  )
}

/**
 * Protege as rotas privadas. Enquanto a sessão carrega (inclusive ao voltar do cache do
 * navegador), mostra só a casca neutra com um esqueleto; sem sessão, leva a Entrar. É só
 * conveniência de navegação: quem protege os dados é a API. Com a sessão, o contador de pendências
 * (consulta a cada 60 s, só com a aba visível) fica disponível para a navegação, o título da aba e o
 * anúncio, e não é refeito quando a casca troca do esqueleto para a tela.
 */
export function RequireStaff() {
  const { status, retry } = useStaffAuth()

  if (status === 'loading') {
    return <LoadingSession />
  }

  if (status === 'unavailable') {
    return <SessionUnavailable onRetry={retry} />
  }

  // Sem sessão: vai a Entrar. O pacote da tela de Entrar pode demorar (rede lenta) e o `Navigate` não
  // desenha nada, então a casca neutra continua à vista durante a troca, em vez de uma tela vazia.
  if (status === 'anonymous') {
    return (
      <>
        <Navigate to={routes.login} replace />
        <NeutralShell label={appContent.pageStates.loadingPage} />
      </>
    )
  }

  return (
    <PendingCountProvider>
      <Outlet />
    </PendingCountProvider>
  )
}
