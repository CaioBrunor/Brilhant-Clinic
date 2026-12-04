// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { ConfirmDialog } from './ConfirmDialog.jsx'

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

afterAll(() => {
  delete HTMLDialogElement.prototype.showModal
  delete HTMLDialogElement.prototype.close
})

afterEach(cleanup)

function renderDialog(props = {}) {
  const onConfirm = vi.fn()
  const onClose = vi.fn()
  render(
    <ConfirmDialog
      title="Confirmar este pedido?"
      text="Confirmar o pedido de Maria?"
      confirmLabel="Confirmar pedido"
      busyLabel="Confirmando"
      onConfirm={onConfirm}
      onClose={onClose}
      {...props}
    />,
  )
  return { onConfirm, onClose }
}

describe('ConfirmDialog', () => {
  it('é um diálogo modal nomeado pelo título e descrito pelo texto', () => {
    renderDialog()

    const dialog = screen.getByRole('dialog', { name: 'Confirmar este pedido?' })
    expect(dialog.hasAttribute('open')).toBe(true)
    expect(document.getElementById(dialog.getAttribute('aria-describedby')).textContent).toBe('Confirmar o pedido de Maria?')
  })

  it('ação comum: o botão que confirma é o principal e recebe o foco', () => {
    renderDialog()

    const confirm = screen.getByRole('button', { name: 'Confirmar pedido' })
    expect(document.activeElement).toBe(confirm)
    expect(confirm.classList.contains('button--primary')).toBe(true)
    expect(screen.getByRole('button', { name: 'Voltar' }).classList.contains('button--secondary')).toBe(true)
  })

  it('ação difícil de desfazer: "Voltar" é o principal e recebe o foco; quem confirma é o botão de alerta', () => {
    renderDialog({ hard: true, confirmLabel: 'Recusar pedido' })

    const keep = screen.getByRole('button', { name: 'Voltar' })
    expect(document.activeElement).toBe(keep)
    expect(keep.classList.contains('button--primary')).toBe(true)
    expect(screen.getByRole('button', { name: 'Recusar pedido' }).classList.contains('button--alert')).toBe(true)
  })

  it('o rótulo da opção segura pode ser trocado ("Manter consulta")', () => {
    renderDialog({ hard: true, keepLabel: 'Manter consulta' })

    expect(screen.getByRole('button', { name: 'Manter consulta' })).toBeTruthy()
  })

  it('confirmar chama onConfirm; voltar fecha', () => {
    const { onConfirm, onClose } = renderDialog()

    fireEvent.click(screen.getByRole('button', { name: 'Confirmar pedido' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('o clique no fundo fecha uma ação comum, mas NÃO uma ação difícil de desfazer', () => {
    const common = renderDialog()
    fireEvent.click(screen.getByRole('dialog'))
    expect(common.onClose).toHaveBeenCalledTimes(1)

    cleanup()
    const hard = renderDialog({ hard: true })
    fireEvent.click(screen.getByRole('dialog'))
    expect(hard.onClose).not.toHaveBeenCalled()
  })

  it('em andamento: botões desabilitados, rótulo de espera e Esc não fecha', () => {
    const { onClose } = renderDialog({ busy: true })

    expect(screen.getByRole('button', { name: /Confirmando/ }).hasAttribute('disabled')).toBe(true)
    expect(screen.getByRole('button', { name: 'Voltar' }).hasAttribute('disabled')).toBe(true)

    const cancel = new Event('cancel', { cancelable: true })
    fireEvent(screen.getByRole('dialog'), cancel)
    expect(cancel.defaultPrevented).toBe(true)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('Esc fora de uma chamada em andamento segue o comportamento do navegador (fecha)', () => {
    renderDialog()

    const cancel = new Event('cancel', { cancelable: true })
    fireEvent(screen.getByRole('dialog'), cancel)

    expect(cancel.defaultPrevented).toBe(false)
  })

  it('mostra o erro dentro do diálogo, que continua aberto, e o aviso de falta de conexão', () => {
    renderDialog({ error: 'Não foi possível falar com o servidor.', offline: true })

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('alert').textContent).toBe('Não foi possível falar com o servidor.')
    expect(within(dialog).getByText('Sem conexão. Esta ação fica desativada até a conexão voltar.')).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: 'Confirmar pedido' }).hasAttribute('disabled')).toBe(true)
  })
})
