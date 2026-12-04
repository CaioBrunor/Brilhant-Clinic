// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Notice } from './Notice.jsx'

afterEach(cleanup)

describe('Notice', () => {
  it('erro é anunciado na hora (role="alert") e leva ícone e texto', () => {
    render(<Notice tone="error">E-mail, senha ou código incorretos.</Notice>)

    const alert = screen.getByRole('alert')
    expect(alert.textContent).toBe('E-mail, senha ou código incorretos.')
    expect(alert.querySelector('svg').getAttribute('aria-hidden')).toBe('true')
  })

  it.each(['info', 'warning', 'success'])('%s é lido com calma (role="status")', (tone) => {
    render(<Notice tone={tone}>Aviso</Notice>)

    expect(screen.getByRole('status').classList.contains(`notice--${tone}`)).toBe(true)
  })

  it('aceita um título e conteúdo composto', () => {
    render(
      <Notice tone="warning" title="Atenção">
        <p>Texto</p>
      </Notice>,
    )

    expect(screen.getByText('Atenção')).toBeTruthy()
    expect(screen.getByText('Texto')).toBeTruthy()
  })

  it('com onClose, mostra "Fechar" e fecha ao clicar (o aviso não some sozinho)', () => {
    const onClose = vi.fn()
    render(
      <Notice tone="info" onClose={onClose}>
        Aviso
      </Notice>,
    )

    screen.getByRole('button', { name: 'Fechar' }).click()

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('sem onClose, não há botão', () => {
    render(<Notice tone="info">Aviso</Notice>)

    expect(screen.queryByRole('button')).toBeNull()
  })

  it('repassa o ref e aceita foco por código (tabIndex -1)', () => {
    const ref = { current: null }
    render(
      <Notice tone="error" ref={ref} tabIndex={-1}>
        Erro
      </Notice>,
    )

    ref.current.focus()

    expect(document.activeElement).toBe(ref.current)
  })
})
