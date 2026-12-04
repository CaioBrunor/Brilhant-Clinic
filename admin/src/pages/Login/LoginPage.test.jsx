// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StaffAuthProvider } from '../../contexts/StaffAuthContext.jsx'
import { apiError, json, loginSummary, OWNER, sessionFor, stubApi } from '../../test/api.js'
import { LoginPage } from './LoginPage.jsx'

vi.mock('../../utils/navigation.js', async (importOriginal) => ({
  ...(await importOriginal()),
  replaceLocation: vi.fn(),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.useRealTimers()
})

const LOGIN = 'POST /api/admin/auth/login'
const ME = 'GET /api/admin/auth/me'

function renderLogin({ path = '/entrar', routes = {} } = {}) {
  const api = stubApi({ [ME]: () => apiError(401, 'UNAUTHENTICATED'), ...routes })
  const router = createMemoryRouter(
    [
      { path: '/entrar', element: <LoginPage /> },
      { path: '/agenda', element: <p>agenda</p> },
    ],
    { initialEntries: [path] },
  )
  render(
    <StaffAuthProvider>
      <RouterProvider router={router} />
    </StaffAuthProvider>,
  )
  return { api, router }
}

const email = () => screen.getByLabelText('E-mail')
const password = () => screen.getByLabelText('Senha')
const code = () => screen.getByLabelText(/^Código/)
const submit = () => screen.getByRole('button', { name: /^Entrar/ })

function fill({ mail = 'brunna@clinica.test', pass = 'segredo-longo', otp = '123456' } = {}) {
  fireEvent.change(email(), { target: { value: mail } })
  fireEvent.change(password(), { target: { value: pass } })
  fireEvent.change(code(), { target: { value: otp } })
}

describe('Entrar', () => {
  it('mostra e-mail, senha e código com rótulos, e põe o foco no e-mail', async () => {
    renderLogin()

    await waitFor(() => expect(document.activeElement).toBe(email()))
    expect(email().getAttribute('autocomplete')).toBe('username')
    expect(password().getAttribute('autocomplete')).toBe('current-password')
    expect(code().getAttribute('autocomplete')).toBe('one-time-code')
    expect(code().getAttribute('inputmode')).toBe('numeric')
    expect(screen.getByRole('heading', { level: 1, name: 'Painel Brilhant Clinic' })).toBeTruthy()
    expect(screen.getByText('Perdeu o acesso? Fale com a proprietária.')).toBeTruthy()
    await waitFor(() => expect(document.title).toBe('Entrar · Painel Brilhant Clinic'))
  })

  it('campos vazios: mostra os erros por campo, foca o primeiro e não envia nada', async () => {
    const { api } = renderLogin()

    fireEvent.click(submit())

    expect(await screen.findByText('Informe o e-mail.')).toBeTruthy()
    expect(screen.getByText('Informe a senha.')).toBeTruthy()
    expect(screen.getByText('Informe o código.')).toBeTruthy()
    await waitFor(() => expect(document.activeElement).toBe(email()))
    expect(email().getAttribute('aria-invalid')).toBe('true')
    expect(api.callsTo(LOGIN)).toHaveLength(0)
  })

  it('código com menos de 6 dígitos é recusado antes de enviar', async () => {
    const { api } = renderLogin()
    fill({ otp: '12345' })

    fireEvent.click(submit())

    expect(await screen.findByText('O código tem 6 dígitos.')).toBeTruthy()
    expect(api.callsTo(LOGIN)).toHaveLength(0)
  })

  it('entra com os três fatores e segue para a agenda', async () => {
    let loggedIn = false
    const { api, router } = renderLogin({
      routes: {
        [ME]: () => (loggedIn ? json({ data: sessionFor(OWNER) }) : apiError(401, 'UNAUTHENTICATED')),
        [LOGIN]: () => {
          loggedIn = true
          return json({ data: loginSummary() })
        },
      },
    })
    fill()
    // Quem digita só os números vê "123 456", mas a API recebe os 6 dígitos puros.
    expect(code().value).toBe('123 456')

    fireEvent.click(submit())

    await waitFor(() => expect(router.state.location.pathname).toBe('/agenda'))
    expect(JSON.parse(api.callsTo(LOGIN)[0][1].body)).toEqual({
      email: 'brunna@clinica.test',
      password: 'segredo-longo',
      code: '123456',
    })
  })

  it('alterna para o código de recuperação e o envia no formato XXXXX-XXXXX', async () => {
    let loggedIn = false
    const { api } = renderLogin({
      routes: {
        [ME]: () => (loggedIn ? json({ data: sessionFor(OWNER) }) : apiError(401, 'UNAUTHENTICATED')),
        [LOGIN]: () => {
          loggedIn = true
          return json({ data: loginSummary({ usedRecoveryCode: true, recoveryCodesRemaining: 9 }) })
        },
      },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Usar código de recuperação' }))

    expect(screen.getByLabelText('Código de recuperação').getAttribute('autocomplete')).toBe('off')
    expect(screen.getByRole('button', { name: 'Usar código do app autenticador' })).toBeTruthy()

    fireEvent.change(email(), { target: { value: 'brunna@clinica.test' } })
    fireEvent.change(password(), { target: { value: 'segredo-longo' } })
    fireEvent.change(screen.getByLabelText('Código de recuperação'), { target: { value: 'abcdefghjk' } })
    fireEvent.click(submit())

    await waitFor(() => expect(api.callsTo(LOGIN)).toHaveLength(1))
    expect(JSON.parse(api.callsTo(LOGIN)[0][1].body).code).toBe('ABCDE-FGHJK')
  })

  it('401: a mesma mensagem para qualquer fator errado, no aviso de erro, e a senha é limpa', async () => {
    renderLogin({ routes: { [LOGIN]: () => apiError(401, 'INVALID_CREDENTIALS', 'x') } })
    fill()

    fireEvent.click(submit())

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toBe('E-mail, senha ou código incorretos.')
    expect(password().value).toBe('')
    await waitFor(() => expect(document.activeElement).toBe(alert))
  })

  it('429: diz quanto esperar e desabilita o botão até o tempo passar', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    renderLogin({
      routes: { [LOGIN]: () => apiError(429, 'TOO_MANY_ATTEMPTS', 'x', { 'Retry-After': '840' }) },
    })
    fill()

    fireEvent.click(submit())

    expect((await screen.findByRole('alert')).textContent).toBe('Muitas tentativas. Tente de novo em 14 minutos.')
    expect(submit().hasAttribute('disabled')).toBe(true)

    await act(async () => {
      await vi.advanceTimersByTimeAsync(840_000)
    })

    expect(submit().hasAttribute('disabled')).toBe(false)
  })

  it('sem conexão: o botão fica desabilitado e nada é enviado', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    const { api } = renderLogin()
    fill()

    expect(submit().hasAttribute('disabled')).toBe(true)
    fireEvent.submit(screen.getByRole('button', { name: /^Entrar/ }).closest('form'))
    await act(async () => {})

    expect(api.callsTo(LOGIN)).toHaveLength(0)
  })

  it.each([
    ['sessao', 'Sua sessão terminou. Entre de novo.'],
    ['primeiro-acesso', 'Primeiro acesso concluído. Aguarde o próximo código do app para entrar.'],
  ])('?motivo=%s mostra o aviso "%s"', async (reason, text) => {
    renderLogin({ path: `/entrar?motivo=${reason}` })

    expect((await screen.findByRole('status')).textContent).toBe(text)
  })

  it('um motivo desconhecido na barra de endereço não mostra nada', async () => {
    renderLogin({ path: '/entrar?motivo=<script>' })

    await act(async () => {})
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('quem já tem sessão vai direto para a agenda', async () => {
    const { router } = renderLogin({ routes: { [ME]: () => json({ data: sessionFor(OWNER) }) } })

    await waitFor(() => expect(router.state.location.pathname).toBe('/agenda'))
  })
})
