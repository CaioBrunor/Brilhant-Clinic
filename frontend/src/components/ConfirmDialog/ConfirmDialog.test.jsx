// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog.jsx'

beforeAll(() => {
  // O jsdom não implementa o <dialog> modal.
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
})

afterEach(cleanup)

function renderDialog(busy) {
  const { container } = render(
    <ConfirmDialog
      title="Cancelar esta consulta?"
      description="O horário volta a ficar livre."
      keepLabel="Manter consulta"
      confirmLabel="Cancelar consulta"
      busy={busy}
      onConfirm={vi.fn()}
      onClose={vi.fn()}
    />,
  )

  return container.querySelector('dialog')
}

// O Esc dispara o evento "cancel" do <dialog>; impedi-lo mantém o diálogo aberto.
const pressEscape = (dialog) => {
  const event = new Event('cancel', { cancelable: true })
  dialog.dispatchEvent(event)
  return event
}

describe('ConfirmDialog', () => {
  it('Esc fecha normalmente', () => {
    expect(pressEscape(renderDialog(false)).defaultPrevented).toBe(false)
  })

  it('com o pedido em andamento, Esc não fecha', () => {
    expect(pressEscape(renderDialog(true)).defaultPrevented).toBe(true)
  })
})
