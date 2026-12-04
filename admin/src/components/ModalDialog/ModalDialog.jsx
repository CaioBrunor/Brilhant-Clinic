import { useEffect, useId, useRef } from 'react'
import './ModalDialog.css'

/**
 * Base dos diálogos (docs/design-painel-administrativo.md, 6.9), em <dialog> modal: o navegador
 * prende o foco, fecha com Esc e devolve o foco a quem o abriu. É montado só quando preciso e abre
 * na montagem.
 *
 * - `onOpen(dialog)`: roda depois de abrir; é onde o diálogo escolhe o foco inicial.
 * - `closeOnBackdrop`: o clique no fundo escurecido fecha (padrão). Ações difíceis de desfazer
 *   desligam isto.
 * - `busy`: a chamada está em andamento; Esc não fecha, o resultado aparece no próprio diálogo.
 * - `descriptionId`: id do texto que descreve o diálogo (`aria-describedby`).
 * Para fechar por um botão de dentro, use `closeDialog` (utils/dialog.js).
 * `onClose` roda ao fechar por qualquer via.
 */
export function ModalDialog({
  title,
  descriptionId,
  busy = false,
  closeOnBackdrop = true,
  onOpen,
  onClose,
  children,
}) {
  const dialogRef = useRef(null)
  const titleId = useId()
  // Só vale na abertura: nem o foco inicial nem o fundo mudam com o diálogo aberto.
  const open = useRef(onOpen)
  const backdropCloses = useRef(closeOnBackdrop)

  useEffect(() => {
    const dialog = dialogRef.current

    if (!dialog.open) {
      dialog.showModal()
    }

    open.current?.(dialog)

    const closeOnClick = (event) => event.target === dialog && backdropCloses.current && dialog.close()
    dialog.addEventListener('click', closeOnClick)

    return () => dialog.removeEventListener('click', closeOnClick)
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="modal-dialog"
      data-surface="glass"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      // O `close` de um diálogo aberto dentro de outro sobe pela árvore do React: só vale o do próprio diálogo.
      onClose={(event) => event.target === event.currentTarget && onClose?.()}
      // Com a chamada em andamento, Esc não fecha: o resultado aparece no próprio diálogo.
      onCancel={(event) => busy && event.preventDefault()}
    >
      <h2 id={titleId}>{title}</h2>
      {children}
    </dialog>
  )
}
