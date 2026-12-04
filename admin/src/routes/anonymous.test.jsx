// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StaffAuthProvider } from '../contexts/StaffAuthContext.jsx'
import { apiError, json, stubApi } from '../test/api.js'
import { routeConfig } from './routeConfig.jsx'

/*
 * Sem sessão, a pessoa vai a Entrar. Em rede lenta o pacote da tela de Entrar demora: até ele chegar,
 * a casca neutra continua na tela (e não uma tela vazia), sem nenhum item de menu e sem pedir nada à API
 * além da sessão. A tela de Entrar é segurada por um portão para o teste olhar esse intervalo.
 */
const gate = vi.hoisted(() => {
  let open
  const promise = new Promise((resolve) => {
    open = resolve
  })

  return { promise, open }
})

vi.mock('../pages/Login/LoginPage.jsx', async (importOriginal) => {
  await gate.promise

  return importOriginal()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('sem sessão', () => {
  it('a casca neutra fica à vista até a tela de Entrar chegar, e a API de pendências nunca é chamada', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} }))
    const api = stubApi({
      'GET /api/admin/auth/me': () => apiError(401, 'UNAUTHENTICATED'),
      'GET /api/admin/appointments/pending-count': () => json({ data: { requested: 9, pendingApproval: 0, awaitingOutcome: 0 } }),
    })
    // A Agenda não é aberta: a sessão decide antes. O portão só prende a tela de Entrar.
    const router = createMemoryRouter(routeConfig, { initialEntries: ['/agenda'] })
    render(
      <StaffAuthProvider>
        <RouterProvider router={router} />
      </StaffAuthProvider>,
    )

    // Sessão negada: a casca neutra segue à vista enquanto Entrar não chega.
    await waitFor(() => expect(api.callsTo('GET /api/admin/auth/me')).toHaveLength(1))
    await waitFor(() => expect(document.querySelector('.admin-layout')).not.toBeNull())
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(router.state.location.pathname).toBe('/agenda')
    expect(document.querySelector('.admin-layout .topbar')).not.toBeNull()
    expect(screen.getByRole('main').textContent).toContain('Carregando a tela')
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(screen.queryByLabelText('E-mail')).toBeNull()

    gate.open()

    expect(await screen.findByLabelText('E-mail', {}, { timeout: 15000 })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/entrar')
    expect(document.querySelector('.admin-layout')).toBeNull()
    expect(api.callsTo('GET /api/admin/appointments/pending-count')).toHaveLength(0)
  }, 20000)
})
