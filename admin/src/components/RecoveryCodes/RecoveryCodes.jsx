import { Copy } from 'lucide-react'
import { recoveryCodesContent } from '../../content/account.js'
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard.js'
import { Button } from '../Button/Button.jsx'
import { Notice } from '../Notice/Notice.jsx'
import './RecoveryCodes.css'

/**
 * Os códigos de recuperação, mostrados uma vez (docs/design-painel-administrativo.md, 7.2,
 * passo 4, e 7.14): aviso, grade de códigos "XXXXX-XXXXX" e "Copiar códigos". Os códigos só
 * existem em memória, nesta tela: nada é guardado no navegador.
 */
export function RecoveryCodes({ codes, warning }) {
  const { status, copy } = useCopyToClipboard()

  return (
    <div className="recovery-codes">
      <Notice tone="warning">
        <p>{warning}</p>
      </Notice>
      <ul className="recovery-codes__list" role="list" aria-label={recoveryCodesContent.listLabel}>
        {codes.map((code) => (
          <li key={code} className="recovery-codes__code">
            {code}
          </li>
        ))}
      </ul>
      <Button icon={Copy} onClick={() => copy(codes.join('\n'))}>
        {recoveryCodesContent.copy}
      </Button>
      <output className="recovery-codes__feedback">
        {status === 'copied' && recoveryCodesContent.copied}
        {status === 'failed' && recoveryCodesContent.copyFailed}
      </output>
    </div>
  )
}
