import { useId, useRef } from 'react'
import { dialogContent } from '../../content/agenda.js'
import { Button } from '../Button/Button.jsx'
import { closeDialog } from '../../utils/dialog.js'
import { ModalDialog } from '../ModalDialog/ModalDialog.jsx'
import { Notice } from '../Notice/Notice.jsx'
import './ConfirmDialog.css'

/**
 * Diálogo de confirmação (docs/design-painel-administrativo.md, 6.9).
 *
 * - Ação comum: quem confirma é o botão principal e recebe o foco.
 * - Ação difícil de desfazer (`hard`): a opção segura ("Voltar") é a principal e recebe o foco;
 *   quem confirma é o botão de alerta com o verbo ("Recusar pedido"); clicar no fundo não fecha.
 * - `busy`: a chamada está em andamento; os botões ficam desabilitados e Esc não fecha.
 * - `error`: texto da falha, mostrado dentro do diálogo, que continua aberto.
 * - `offline`: sem conexão, o botão que grava fica desabilitado e o diálogo avisa.
 * `onClose` roda ao fechar por qualquer via.
 */
export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  busyLabel,
  keepLabel = dialogContent.keep,
  hard = false,
  busy = false,
  error,
  offline = false,
  onConfirm,
  onClose,
}) {
  const safeRef = useRef(null)
  const confirmRef = useRef(null)
  const textId = useId()

  const keepButton = (
    <Button
      key="keep"
      ref={safeRef}
      variant={hard ? 'primary' : 'secondary'}
      disabled={busy}
      onClick={closeDialog}
    >
      {keepLabel}
    </Button>
  )
  const confirmButton = (
    <Button
      key="confirm"
      ref={confirmRef}
      variant={hard ? 'alert' : 'primary'}
      busy={busy}
      busyLabel={busyLabel}
      disabled={offline}
      onClick={onConfirm}
    >
      {confirmLabel}
    </Button>
  )

  return (
    <ModalDialog
      title={title}
      descriptionId={textId}
      busy={busy}
      closeOnBackdrop={!hard}
      // O foco inicial vai ao botão principal: o que confirma (ação comum) ou o que volta (difícil).
      onOpen={() => (hard ? safeRef : confirmRef).current.focus()}
      onClose={onClose}
    >
      <p id={textId} className="confirm-dialog__text">
        {text}
      </p>
      {error && <Notice tone="error">{error}</Notice>}
      {offline && <Notice tone="info">{dialogContent.offline}</Notice>}
      <div className="confirm-dialog__actions">
        {/* O principal fica à direita: na ação difícil, "Voltar" vem depois do botão de alerta. */}
        {hard ? [confirmButton, keepButton] : [keepButton, confirmButton]}
      </div>
    </ModalDialog>
  )
}
