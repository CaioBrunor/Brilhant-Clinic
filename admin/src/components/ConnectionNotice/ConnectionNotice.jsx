import { CircleCheck, WifiOff } from 'lucide-react'
import { appContent } from '../../content/app.js'
import { useConnectionNotice } from '../../hooks/useConnectionNotice.js'
import './ConnectionNotice.css'

/**
 * Faixa de conexão no topo do app (docs/design-painel-administrativo.md, 6.15). A região
 * `role="status"` fica sempre no documento, para os leitores de tela anunciarem o texto que
 * entra. Sem conexão, os botões que gravam ficam desabilitados e nada é enfileirado.
 */
export function ConnectionNotice() {
  const notice = useConnectionNotice()
  const Icon = notice === 'offline' ? WifiOff : CircleCheck

  return (
    <output className="connection-notice-region">
      {notice && (
        <p className={`connection-notice connection-notice--${notice}`}>
          <Icon className="connection-notice__icon" aria-hidden="true" strokeWidth={1.75} />
          <span>{notice === 'offline' ? appContent.connection.offline : appContent.connection.restored}</span>
        </p>
      )}
    </output>
  )
}
