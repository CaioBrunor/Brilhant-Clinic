import { CircleAlert, CircleCheck, Info } from 'lucide-react'
import './FormNotice.css'

const TONES = {
  error: { icon: CircleAlert, role: 'alert' },
  success: { icon: CircleCheck, role: 'status' },
  info: { icon: Info, role: 'status' },
}

/**
 * Aviso dentro de um formulário. O tom define o ícone e o papel de acessibilidade:
 * `error` é lido na hora (role="alert"); `success` e `info` são lidos com calma (role="status").
 * O estado nunca depende só da cor: há sempre ícone e texto.
 */
export function FormNotice({ tone = 'info', children }) {
  const { icon: Icon, role } = TONES[tone]

  return (
    <div className={`form-notice form-notice--${tone}`} role={role}>
      <Icon className="form-notice__icon" aria-hidden="true" strokeWidth={1.5} />
      <p className="form-notice__text">{children}</p>
    </div>
  )
}
