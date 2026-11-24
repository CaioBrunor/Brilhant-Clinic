import { Button } from '../components/Button/Button.jsx'
import { MessagePage } from '../components/MessagePage/MessagePage.jsx'
import { pwaContent } from '../content/pwa.js'
import { useOnlineStatus } from '../hooks/useOnlineStatus.js'

/** Tela exibida quando uma rota falha ao carregar ou ao renderizar. */
export function RouteError() {
  const online = useOnlineStatus()

  return (
    <main>
      <MessagePage
        title="Não foi possível abrir esta página"
        actions={<Button onClick={() => window.location.reload()}>Recarregar a página</Button>}
      >
        <p>
          {online
            ? 'Verifique a conexão com a internet e recarregue a página.'
            : pwaContent.pageUnavailable.offlineMessage}
        </p>
      </MessagePage>
    </main>
  )
}
