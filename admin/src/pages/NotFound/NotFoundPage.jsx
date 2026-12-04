import { FileQuestion } from 'lucide-react'
import { PageState } from '../../components/PageState/PageState.jsx'
import { Button } from '../../components/Button/Button.jsx'
import { appContent } from '../../content/app.js'
import { routes } from '../../content/navigation.js'

const { notFound, goToAgenda } = appContent.pageStates

export function NotFoundPage() {
  return (
    <PageState icon={FileQuestion} title={notFound.title} text={notFound.text}>
      <Button variant="primary" to={routes.agenda}>
        {goToAgenda}
      </Button>
    </PageState>
  )
}
