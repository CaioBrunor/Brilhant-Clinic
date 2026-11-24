import { RefreshCw } from 'lucide-react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { pwaContent } from '../../content/pwa.js'

/**
 * Avisa que há uma versão nova do site. A página nunca é recarregada sozinha:
 * só quando a pessoa clica em "Atualizar".
 */
export function UpdateNotice() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW()
  const { title, message, action, dismiss } = pwaContent.update

  return (
    <output aria-live="polite" className="pwa-notice-region">
      {needRefresh && (
        <div className="pwa-notice pwa-notice--update">
          <RefreshCw className="pwa-notice__icon" aria-hidden="true" strokeWidth={1.5} />
          <div className="pwa-notice__text">
            <p className="pwa-notice__title">{title}</p>
            <p className="pwa-notice__message">{message}</p>
            <div className="pwa-notice__actions">
              <button
                type="button"
                className="pwa-notice__button pwa-notice__button--primary"
                onClick={() => updateServiceWorker(true)}
              >
                {action}
              </button>
              <button
                type="button"
                className="pwa-notice__button"
                onClick={() => setNeedRefresh(false)}
              >
                {dismiss}
              </button>
            </div>
          </div>
        </div>
      )}
    </output>
  )
}
