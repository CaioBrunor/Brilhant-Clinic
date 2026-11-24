// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it } from 'vitest'
import { AuthContext } from '../../contexts/authContext.js'
import { RequireAuth } from './RequireAuth.jsx'

afterEach(cleanup)

function renderGuard(session) {
  const router = createMemoryRouter(
    [{ path: '/', Component: RequireAuth, children: [{ index: true, element: <p>conteúdo</p> }] }],
    { initialEntries: ['/'] },
  )
  render(
    <AuthContext value={session}>
      <RouterProvider router={router} />
    </AuthContext>,
  )
}

describe('RequireAuth: título da aba', () => {
  it('enquanto a sessão carrega, a aba diz que a sessão está sendo verificada', () => {
    renderGuard({ status: 'loading', user: null })

    expect(screen.getByText('Verificando sua sessão')).toBeTruthy()
    expect(document.title).toBe('Verificando sua sessão | Brilhant Clinic')
  })
})
