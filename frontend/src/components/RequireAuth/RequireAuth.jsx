import { Navigate, Outlet, useLocation } from 'react-router'
import { authContent } from '../../content/auth.js'
import { routes } from '../../content/navigation.js'
import { useAuth } from '../../contexts/useAuth.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import './RequireAuth.css'

// Só existe enquanto a sessão carrega, para o título da aba não competir com o da página.
function SessionLoading() {
  useDocumentTitle(authContent.guard.loading)

  return (
    <section className="require-auth" data-surface="dark">
      <output className="require-auth__status">
        <span className="require-auth__spinner" aria-hidden="true" />
        {authContent.guard.loading}
      </output>
    </section>
  )
}

/**
 * Protege as rotas filhas. Enquanto a sessão carrega, mostra um estado de carregamento; sem
 * sessão, leva para o login guardando o caminho de volta em `retorno`.
 * É só conveniência de navegação: quem protege os dados é a API.
 */
export function RequireAuth() {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'loading') {
    return <SessionLoading />
  }

  if (status === 'anonymous') {
    const returnTo = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to={`${routes.login}?retorno=${encodeURIComponent(returnTo)}`} replace />
  }

  return <Outlet />
}
