import { MessageCircle, Phone } from 'lucide-react'
import { detailContent } from '../../content/agenda.js'
import { formatPhone, phoneLinks } from '../../utils/phone.js'
import { Button } from '../Button/Button.jsx'
import './ContactButtons.css'

/**
 * Contato do paciente: o telefone em texto e os botões "Ligar" e "WhatsApp". Os links saem só do
 * número normalizado (E.164) que a API devolve, nunca de um texto digitado, e o WhatsApp abre sem
 * mensagem pronta e em nova aba: abrir a conversa é ação da pessoa, o sistema não envia nada.
 * Se o número não estiver normalizado, só o texto aparece.
 */
export function ContactButtons({ phone }) {
  const links = phoneLinks(phone)

  return (
    <div className="contact-buttons">
      <p className="contact-buttons__phone">{formatPhone(phone)}</p>
      {links && (
        <div className="contact-buttons__actions">
          <Button href={links.tel} icon={Phone}>
            {detailContent.call}
          </Button>
          <Button href={links.whatsapp} newTab icon={MessageCircle}>
            {detailContent.whatsapp}
          </Button>
        </div>
      )}
    </div>
  )
}
