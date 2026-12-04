import { CircleCheck, Info, TriangleAlert } from 'lucide-react'
import { appContent } from '../../content/app.js'
import { Button } from '../Button/Button.jsx'
import './Notice.css'

const TONES = {
  info: { icon: Info, role: 'status' },
  warning: { icon: TriangleAlert, role: 'status' },
  error: { icon: TriangleAlert, role: 'alert' },
  success: { icon: CircleCheck, role: 'status' },
}

/**
 * Aviso em bloco (docs/design-painel-administrativo.md, 6.4). O estado nunca depende só da cor:
 * há sempre ícone e texto. `error` é lido na hora (`role="alert"`); os demais, com calma.
 * Não some sozinho: com `onClose`, a pessoa o fecha. `ref` e `tabIndex={-1}` deixam o foco
 * ir até ele depois de uma falha.
 */
export function Notice({ tone = 'info', title, onClose, ref, children, ...rest }) {
  const { icon: Icon, role } = TONES[tone]

  return (
    <div ref={ref} className={`notice notice--${tone}`} role={role} {...rest}>
      <Icon className="notice__icon" aria-hidden="true" strokeWidth={1.75} />
      <div className="notice__body">
        {title && <p className="notice__title">{title}</p>}
        {children}
      </div>
      {onClose && (
        <Button variant="ghost" onClick={onClose}>
          {appContent.close}
        </Button>
      )}
    </div>
  )
}
