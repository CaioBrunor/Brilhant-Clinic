import { ConnectionNotice } from '../ConnectionNotice/ConnectionNotice.jsx'
import { UpdateNotice } from '../UpdateNotice/UpdateNotice.jsx'
import './PwaNotices.css'

/** Pilha de avisos da PWA, fixa no pé da tela e sem bloquear a navegação. */
export function PwaNotices() {
  return (
    <div className="pwa-notices">
      <UpdateNotice />
      <ConnectionNotice />
    </div>
  )
}
