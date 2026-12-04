import { Copy } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { teamContent } from '../../content/team.js'
import { useCopyToClipboard } from '../../hooks/useCopyToClipboard.js'
import { formatDayMonthTime } from '../../utils/clinicDate.js'
import { Button } from '../Button/Button.jsx'
import { Notice } from '../Notice/Notice.jsx'
import { TextField } from '../TextField/TextField.jsx'
import './InviteLink.css'

const content = teamContent.link
const COPIED_LABEL_MS = 4000

/**
 * O link de primeiro acesso, mostrado UMA vez (docs/design-painel-administrativo.md, 7.11): aviso,
 * o link num campo somente leitura que se seleciona ao receber o foco, "Copiar link" (o rótulo vira
 * "Link copiado" por 4 s, anunciado com `aria-live`), a validade e "Fechar". O link só existe em
 * memória, nesta tela: nada é guardado no navegador nem vai para o endereço. O foco inicial vai ao
 * aviso, que o leitor de tela lê primeiro.
 */
export function InviteLink({ name, setupUrl, expiresAt, onClose }) {
  const { status, copy } = useCopyToClipboard({ resetAfter: COPIED_LABEL_MS })
  const noticeRef = useRef(null)

  useEffect(() => {
    noticeRef.current.focus()
  }, [])

  return (
    <div className="invite-link">
      <Notice ref={noticeRef} tabIndex={-1} tone="warning">
        <p>{content.warning}</p>
      </Notice>

      <p className="invite-link__person">{content.forPerson(name)}</p>

      <TextField
        label={content.label}
        readOnly
        value={setupUrl}
        autoComplete="off"
        onFocus={(event) => event.target.select()}
      />

      <div className="invite-link__copy">
        <Button variant="primary" icon={Copy} onClick={() => copy(setupUrl)}>
          {status === 'copied' ? content.copied : content.copy}
        </Button>
        <output className="invite-link__feedback">
          {status === 'copied' && content.copiedAnnouncement}
          {status === 'failed' && content.copyFailed}
        </output>
      </div>

      <p className="invite-link__valid">{content.validUntil(formatDayMonthTime(expiresAt))}</p>

      <Button onClick={onClose}>{content.close}</Button>
    </div>
  )
}
