import { TriangleAlert } from 'lucide-react'
import { Button } from '../components/Button/Button.jsx'
import { PageState } from '../components/PageState/PageState.jsx'
import { appContent } from '../content/app.js'

const { routeError } = appContent

/** Falha ao abrir uma tela (por exemplo, o pacote da tela não carregou): oferece recarregar. */
export function RouteError() {
  return (
    <main id="conteudo" className="admin-layout" data-surface="glass">
      <PageState icon={TriangleAlert} title={routeError.title} text={routeError.text}>
        <Button variant="primary" onClick={() => window.location.reload()}>
          {routeError.action}
        </Button>
      </PageState>
    </main>
  )
}
