import { useEffect, useId, useRef } from 'react'
import { Button } from '../Button/Button.jsx'
import { FormNotice } from '../FormNotice/FormNotice.jsx'
import './ConfirmDialog.css'

/**
 * Diálogo de confirmação em <dialog> modal: o navegador prende o foco, fecha com Esc e devolve
 * o foco a quem o abriu. É montado só quando preciso e abre na montagem. O foco inicial cai
 * em "manter" (a ação segura), que vem primeiro. `onClose` roda ao fechar por qualquer via.
 */
export function ConfirmDialog({
  title,
  description,
  keepLabel,
  confirmLabel,
  busy = false,
  confirmDisabled = false,
  error,
  notice,
  onConfirm,
  onClose,
}) {
  const dialogRef = useRef(null)
  const titleId = useId()
  const descriptionId = useId()

  useEffect(() => {
    const dialog = dialogRef.current

    if (!dialog.open) {
      dialog.showModal()
    }
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="confirm-dialog"
      data-surface="dark"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onClose={onClose}
      // Com o pedido em andamento, Esc não fecha: o resultado aparece no próprio diálogo.
      onCancel={(event) => busy && event.preventDefault()}
    >
      <h2 id={titleId} className="confirm-dialog__title">
        {title}
      </h2>
      <p id={descriptionId} className="confirm-dialog__description">
        {description}
      </p>

      {error && <FormNotice tone="error">{error}</FormNotice>}
      {notice && <FormNotice tone="info">{notice}</FormNotice>}

      <div className="confirm-dialog__actions">
        <Button variant="solid" onClick={() => dialogRef.current.close()} disabled={busy}>
          {keepLabel}
        </Button>
        <Button onClick={onConfirm} disabled={busy || confirmDisabled}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  )
}
