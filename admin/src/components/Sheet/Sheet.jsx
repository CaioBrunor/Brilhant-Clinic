import { X } from 'lucide-react'
import { useEffect, useId, useRef } from 'react'
import { appContent } from '../../content/app.js'
import { Button } from '../Button/Button.jsx'
import './Sheet.css'

// Num grupo de rádios (mesmo `name`, no mesmo formulário ou documento), a opção marcada; fora dele, o próprio campo.
function initialFocusOf(field) {
  if (field?.type !== 'radio' || !field.name) {
    return field
  }

  const group = [...field.getRootNode().querySelectorAll('input[type="radio"]')].filter(
    (radio) => radio.name === field.name && radio.form === field.form,
  )

  return group.find((radio) => radio.checked) ?? field
}

/**
 * Folha (docs/design-painel-administrativo.md, 6.10): <dialog> modal que sobe de baixo no
 * celular e entra pela direita a partir de `lg`. O navegador prende o foco, fecha com Esc e
 * devolve o foco a quem a abriu. É montada só quando preciso e abre na montagem; ao abrir, o
 * foco vai ao título (ou ao primeiro campo, com `focusFirstField`, nas folhas de formulário).
 * `onClose` roda ao fechar por qualquer via (Esc, "Fechar", fundo).
 */
export function Sheet({ title, onClose, focusFirstField = false, children }) {
  const dialogRef = useRef(null)
  const headingRef = useRef(null)
  const titleId = useId()
  // Só vale na abertura: o foco inicial não muda com a folha aberta.
  const focusFirst = useRef(focusFirstField)

  useEffect(() => {
    const dialog = dialogRef.current

    if (!dialog.open) {
      dialog.showModal()
    }

    // Detalhe: o foco vai ao título. Formulário: ao primeiro campo; se for um grupo de opções (radio),
    // à opção marcada (ou à primeira, se nenhuma estiver marcada): foco numa opção não marcada
    // seria lido como "não marcado" e a seta do teclado já trocaria o valor.
    const firstField = focusFirst.current
      ? dialog.querySelector('.sheet__body input, .sheet__body select, .sheet__body textarea')
      : null
    ;(initialFocusOf(firstField) ?? headingRef.current).focus()

    // Clique no fundo escurecido (o próprio <dialog>, fora do conteúdo) fecha a folha. O ouvinte
    // fica aqui, e não no JSX: o fundo não é um controle, e o teclado já fecha com Esc e "Fechar".
    const closeOnBackdrop = (event) => event.target === dialog && dialog.close()
    dialog.addEventListener('click', closeOnBackdrop)

    return () => dialog.removeEventListener('click', closeOnBackdrop)
  }, [])

  return (
    <dialog
      ref={dialogRef}
      className="sheet"
      data-surface="glass"
      aria-labelledby={titleId}
      // O `close` de um diálogo aberto dentro da folha (confirmação, valor) sobe pela árvore do React até aqui:
      // só vale o da própria folha.
      onClose={(event) => event.target === event.currentTarget && onClose?.()}
    >
      <header className="sheet__header">
        <h2 id={titleId} ref={headingRef} className="sheet__title" tabIndex={-1}>
          {title}
        </h2>
        <Button
          variant="icon"
          icon={X}
          aria-label={appContent.close}
          onClick={() => dialogRef.current.close()}
        />
      </header>
      <div className="sheet__body">{children}</div>
    </dialog>
  )
}
