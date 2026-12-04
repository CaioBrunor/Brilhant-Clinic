import { ShieldOff } from 'lucide-react'
import { PageState } from '../../components/PageState/PageState.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { appContent } from '../../content/app.js'
import { routes } from '../../content/navigation.js'

const { forbidden, goToAgenda } = appContent.pageStates

/** "Sem permissão": rota de outro perfil aberta pelo endereço. Não busca nada na API. */
export function ForbiddenPage() {
  return (
    <PageState icon={ShieldOff} title={forbidden.title} text={forbidden.text}>
      <Button variant="primary" to={routes.agenda}>
        {goToAgenda}
      </Button>
    </PageState>
  )
}
