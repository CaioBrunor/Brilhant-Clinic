// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { AuthShell } from './AuthShell.jsx'

afterEach(cleanup)

describe('AuthShell: botão de tema', () => {
  it('Entrar e Primeiro acesso têm o botão de tema, para trocar antes de entrar', () => {
    render(
      <AuthShell pageTitle="Entrar" title="Painel Brilhant Clinic">
        <input aria-label="E-mail" />
      </AuthShell>,
    )

    expect(screen.getByRole('switch', { name: 'Tema escuro' })).toBeTruthy()
  })

  it('o botão vem depois do cartão no HTML: não entra no Tab antes do formulário', () => {
    const { container } = render(
      <AuthShell pageTitle="Entrar" title="Painel Brilhant Clinic">
        <input aria-label="E-mail" />
      </AuthShell>,
    )
    const shell = container.querySelector('.auth-shell')

    expect(shell.lastElementChild.contains(screen.getByRole('switch'))).toBe(true)
    expect(shell.firstElementChild.tagName).toBe('MAIN')
  })
})
