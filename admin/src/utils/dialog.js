/** Fecha o diálogo que contém o botão clicado (o mesmo caminho do Esc: o `onClose` do diálogo roda). */
export function closeDialog(event) {
  event.currentTarget.closest('dialog').close()
}
