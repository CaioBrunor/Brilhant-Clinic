import { Button } from '../../components/Button/Button.jsx'
import { MessagePage } from '../../components/MessagePage/MessagePage.jsx'
import { routes } from '../../content/navigation.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'

export function NotFoundPage() {
  useDocumentTitle('Página não encontrada')

  return (
    <MessagePage
      title="Página não encontrada"
      actions={<Button to={routes.home}>Voltar ao início</Button>}
    >
      <p>O endereço aberto não existe ou mudou de lugar.</p>
    </MessagePage>
  )
}
