// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StaffAuthContext } from '../../contexts/staffAuthContext.js'
import { WelcomeNotice } from './WelcomeNotice.jsx'

afterEach(cleanup)

function renderNotice(welcome, dismissWelcome = () => {}) {
  const router = createMemoryRouter([
    {
      path: '/',
      element: (
        <StaffAuthContext value={{ welcome, dismissWelcome }}>
          <WelcomeNotice />
        </StaffAuthContext>
      ),
    },
  ])
  render(<RouterProvider router={router} />)
}

const entry = (overrides = {}) => ({
  previousLoginAt: '2026-11-23T21:40:00.000Z',
  failedLoginsSinceLastLogin: 0,
  usedRecoveryCode: false,
  recoveryCodesRemaining: null,
  ...overrides,
})

describe('WelcomeNotice', () => {
  it('sem resumo da entrada, não mostra nada', () => {
    renderNotice(null)

    expect(screen.queryByRole('status')).toBeNull()
  })

  it('mostra o último acesso no fuso da clínica', () => {
    renderNotice(entry())

    expect(screen.getByText('Último acesso: 23/11/2026 às 18:40.')).toBeTruthy()
    expect(screen.queryByText(/tentativa/)).toBeNull()
  })

  it('avisa as entradas recusadas desde então (no singular e no plural)', () => {
    renderNotice(entry({ failedLoginsSinceLastLogin: 1 }))
    expect(screen.getByText('Desde então, 1 tentativa de entrada recusada nesta conta.')).toBeTruthy()

    cleanup()
    renderNotice(entry({ failedLoginsSinceLastLogin: 3 }))
    expect(screen.getByText('Desde então, 3 tentativas de entrada recusadas nesta conta.')).toBeTruthy()
  })

  it('primeira entrada (sem acesso anterior): não inventa uma data', () => {
    renderNotice(entry({ previousLoginAt: null, failedLoginsSinceLastLogin: 0 }))

    expect(screen.queryByText(/Último acesso/)).toBeNull()
  })

  it('depois de usar um código de recuperação, avisa quantos restam e leva a Minha conta', () => {
    renderNotice(entry({ usedRecoveryCode: true, recoveryCodesRemaining: 4 }))

    expect(screen.getByText('Restam 4 códigos de recuperação. Gere novos em Minha conta.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Minha conta' }).getAttribute('href')).toBe('/conta')
  })

  it('o aviso fica até a pessoa fechar', () => {
    const dismiss = vi.fn()
    renderNotice(entry(), dismiss)

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))

    expect(dismiss).toHaveBeenCalledTimes(1)
  })
})
