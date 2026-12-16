import { useEffect, useRef, useState } from 'react'
import { anamnesisContent } from '../../content/anamnesis.js'
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js'
import { useIdleExpiry } from '../../hooks/useIdleExpiry.js'
import { Button } from '../Button/Button.jsx'
import { Notice } from '../Notice/Notice.jsx'
import './IdleGate.css'

const content = anamnesisContent.idle

// A tela fechada não tem `h1`: o título da aba é genérico (nunca o nome do paciente) e o aviso recebe o foco,
// para o leitor de tela ouvir que a ficha saiu da tela.
function Closed({ onReopen }) {
  const ref = useRef(null)
  useDocumentTitle(anamnesisContent.fill.title)

  useEffect(() => {
    ref.current?.focus()
  }, [])

  return (
    <div className="idle-gate__closed">
      <Notice ref={ref} tone="info" tabIndex={-1}>
        {content.closed}
      </Notice>
      <Button variant="primary" onClick={onReopen}>
        {content.reopen}
      </Button>
    </div>
  )
}

function Open({ children, onExpire }) {
  const { warning, keepOpen } = useIdleExpiry(onExpire)

  return (
    <>
      {warning && (
        <div className="idle-gate__warning">
          <Notice tone="warning">
            <span>{content.warning}</span>
          </Notice>
          <Button onClick={keepOpen}>{content.keep}</Button>
        </div>
      )}
      {children}
    </>
  )
}

/**
 * Guarda das telas com dado de saúde (docs/painel-administrativo.md, 17.5): depois de 10 min sem
 * interação desmonta os filhos (a ficha e o que foi digitado saem da memória da página), com aviso aos
 * 8 min e o botão "Continuar". Abrir de novo monta os filhos do zero, o que é uma leitura nova (auditada).
 */
export function IdleGate({ children }) {
  const [expired, setExpired] = useState(false)

  if (expired) {
    return <Closed onReopen={() => setExpired(false)} />
  }

  return <Open onExpire={() => setExpired(true)}>{children}</Open>
}
