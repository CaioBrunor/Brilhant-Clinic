// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { Sheet } from './Sheet.jsx'

// O jsdom não implementa o <dialog> modal: estes métodos imitam o que o navegador faz.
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

describe('Sheet', () => {
  it('abre como diálogo modal, nomeado pelo título, com o foco no título', () => {
    render(
      <Sheet title="Mais" onClose={() => {}}>
        <p>conteúdo</p>
      </Sheet>,
    )

    const dialog = screen.getByRole('dialog', { name: 'Mais' })
    expect(dialog.hasAttribute('open')).toBe(true)
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: 'Mais' }))
    expect(screen.getByText('conteúdo')).toBeTruthy()
  })

  it('folha de formulário: o foco inicial vai ao primeiro campo, não ao título', () => {
    render(
      <Sheet title="Novo bloqueio" onClose={() => {}} focusFirstField>
        <input aria-label="Primeiro campo" />
      </Sheet>,
    )

    expect(document.activeElement).toBe(screen.getByLabelText('Primeiro campo'))
  })

  it('grupo de opções sem nenhuma marcada: o foco inicial vai à primeira opção', () => {
    render(
      <Sheet title="Novo bloqueio" onClose={() => {}} focusFirstField>
        <input type="radio" name="tipo" aria-label="Dia inteiro" />
        <input type="radio" name="tipo" aria-label="Período" />
      </Sheet>,
    )

    expect(document.activeElement).toBe(screen.getByLabelText('Dia inteiro'))
  })

  it('só o grupo do primeiro campo conta: outro grupo com opção marcada não puxa o foco', () => {
    render(
      <Sheet title="Novo bloqueio" onClose={() => {}} focusFirstField>
        <input type="radio" name="a" aria-label="A1" />
        <input type="radio" name="a" aria-label="A2" />
        <input type="radio" name="b" aria-label="B2" defaultChecked />
      </Sheet>,
    )

    expect(document.activeElement).toBe(screen.getByLabelText('A1'))
  })

  it('o botão "Fechar" fecha e avisa quem abriu', () => {
    const onClose = vi.fn()
    render(
      <Sheet title="Mais" onClose={onClose}>
        <p>conteúdo</p>
      </Sheet>,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('clicar no fundo escurecido fecha; clicar no conteúdo não', () => {
    const onClose = vi.fn()
    render(
      <Sheet title="Mais" onClose={onClose}>
        <p>conteúdo</p>
      </Sheet>,
    )

    fireEvent.click(screen.getByText('conteúdo'))
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('dialog'))
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('Esc (evento close do navegador) também avisa quem abriu', () => {
    const onClose = vi.fn()
    render(
      <Sheet title="Mais" onClose={onClose}>
        <p>conteúdo</p>
      </Sheet>,
    )

    fireEvent(screen.getByRole('dialog'), new Event('close'))

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('fechar um diálogo aberto dentro da folha não fecha a folha (o `close` sobe pela árvore do React)', () => {
    const onClose = vi.fn()
    render(
      <Sheet title="Detalhe" onClose={onClose}>
        <dialog aria-label="Interno" open />
      </Sheet>,
    )

    fireEvent(screen.getByRole('dialog', { name: 'Interno' }), new Event('close'))

    expect(onClose).not.toHaveBeenCalled()
  })
})
