import { Wifi, WifiOff } from 'lucide-react'
import { pwaContent } from '../../content/pwa.js'
import { useConnectionNotice } from '../../hooks/useConnectionNotice.js'

/**
 * Avisa a perda e o restabelecimento da conexão. A região `role="status"` fica
 * sempre no documento, para que os leitores de tela anunciem o texto que entra.
 */
export function ConnectionNotice() {
  const notice = useConnectionNotice()
  const content = notice === 'offline' ? pwaContent.offline : pwaContent.restored
  const Icon = notice === 'offline' ? WifiOff : Wifi

  return (
    <output aria-live="polite" className="pwa-notice-region">
      {notice && (
        <div className={`pwa-notice pwa-notice--${notice}`}>
          <Icon className="pwa-notice__icon" aria-hidden="true" strokeWidth={1.5} />
          <div className="pwa-notice__text">
            <p className="pwa-notice__title">{content.title}</p>
            {content.message && <p className="pwa-notice__message">{content.message}</p>}
          </div>
        </div>
      )}
    </output>
  )
}
