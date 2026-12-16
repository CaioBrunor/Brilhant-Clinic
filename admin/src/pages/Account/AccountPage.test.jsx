// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useEffect } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { StaffAuthProvider } from '../../contexts/StaffAuthContext.jsx'
import { useStaffAuth } from '../../contexts/useStaffAuth.js'
import { apiError, json, loginSummary, noContent, OWNER, RECEPTION, sessionFor, stubApi } from '../../test/api.js'
import { replaceLocation } from '../../utils/navigation.js'
import { AccountPage } from './AccountPage.jsx'

vi.mock('../../utils/navigation.js', async (importOriginal) => ({
  ...(await importOriginal()),
  replaceLocation: vi.fn(),
}))

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.mocked(replaceLocation).mockClear()
})

const ME = 'GET /api/admin/auth/me'
const PASSWORD = 'POST /api/admin/auth/password'
const RECOVERY = 'POST /api/admin/auth/recovery-codes'
const REVOKE = 'POST /api/admin/auth/sessions/revoke-others'
const LOGOUT = 'POST /api/admin/auth/logout'
const CODES = Array.from({ length: 10 }, (_, index) => `ZZZZZ-1111${index}`)

const withLastLogin = (staff) => ({ ...staff, lastLoginAt: '2026-11-24T12:30:00.000Z' })

async function renderAccount({ staff = OWNER, routes = {}, usedRecoveryCode = false } = {}) {
  const api = stubApi({
    [ME]: () => json({ data: sessionFor(withLastLogin(staff)) }),
    ...routes,
  })
  const router = createMemoryRouter([{ path: '/conta', element: <AccountPage /> }], {
    initialEntries: ['/conta'],
  })
  render(
    <StaffAuthProvider>
      <AuthGate usedRecoveryCode={usedRecoveryCode} staff={staff}>
        <RouterProvider router={router} />
      </AuthGate>
    </StaffAuthProvider>,
  )
  await screen.findByRole('heading', { level: 1, name: 'Minha conta' })
  return api
}

// Quando a entrada foi com código de recuperação, o teste entra de verdade (login + /me), para o
// contexto guardar o resumo da entrada.
function AuthGate({ usedRecoveryCode, staff, children }) {
  const { status, login } = useStaffAuth()

  useEffect(() => {
    if (usedRecoveryCode && status === 'anonymous') {
      login({ email: staff.email, password: 'x', code: 'ABCDE-FGHJK' })
    }
  }, [usedRecoveryCode, status, login, staff])

  return status === 'authenticated' ? children : null
}

const codeFields = () => screen.getAllByLabelText('Código do autenticador')

function sectionOf(title) {
  return screen.getByRole('region', { name: title })
}

describe('Minha conta: dados', () => {
  it('mostra nome, e-mail, perfil e último acesso no fuso da clínica', async () => {
    await renderAccount({ staff: RECEPTION })

    const list = document.querySelector('dl')
    expect(within(list).getByText('Maria Souza')).toBeTruthy()
    expect(within(list).getByText('maria@clinica.test')).toBeTruthy()
    expect(within(list).getByText('Recepção')).toBeTruthy()
    expect(within(list).getByText('24/11/2026 às 09:30')).toBeTruthy()
    await waitFor(() => expect(document.title).toBe('Minha conta · Painel Brilhant Clinic'))
  })

  it('tem três seções, cada uma com o campo do código do autenticador', async () => {
    await renderAccount()

    for (const title of ['Senha', 'Códigos de recuperação', 'Sessões']) {
      expect(sectionOf(title)).toBeTruthy()
    }
    expect(codeFields()).toHaveLength(3)
  })
})

describe('Minha conta: o código do app logo depois de entrar', () => {
  it('cada campo de código avisa que, se a pessoa acabou de entrar, deve aguardar o próximo código', async () => {
    await renderAccount()

    const hints = screen.getAllByText('Digite o código atual do app autenticador. Se acabou de entrar, aguarde o próximo código.')

    expect(hints).toHaveLength(3)
    // A dica está ligada ao campo (leitor de tela a lê junto com o rótulo).
    for (const field of codeFields()) {
      const describedBy = field.getAttribute('aria-describedby').split(' ')
      expect(describedBy.some((id) => document.getElementById(id)?.textContent.includes('aguarde o próximo código'))).toBe(true)
    }
  })
})

describe('Minha conta: trocar a senha', () => {
  const fill = (section, { current = 'antiga-senha-1', next = 'nova-senha-123', code = '654321' } = {}) => {
    fireEvent.change(within(section).getByLabelText('Senha atual'), { target: { value: current } })
    fireEvent.change(within(section).getByLabelText('Nova senha'), { target: { value: next } })
    fireEvent.change(within(section).getByLabelText('Código do autenticador'), { target: { value: code } })
    fireEvent.click(within(section).getByRole('button', { name: 'Trocar senha' }))
  }

  it('envia senha atual, nova e código; avisa o sucesso e que as outras sessões acabaram', async () => {
    const api = await renderAccount({ routes: { [PASSWORD]: () => noContent() } })

    fill(sectionOf('Senha'))

    expect((await screen.findByText('Senha trocada. As outras sessões foram encerradas.'))).toBeTruthy()
    expect(JSON.parse(api.callsTo(PASSWORD)[0][1].body)).toEqual({
      currentPassword: 'antiga-senha-1',
      newPassword: 'nova-senha-123',
      code: '654321',
    })
  })

  it('valida antes de enviar (senha nova curta, código incompleto)', async () => {
    const api = await renderAccount()

    fill(sectionOf('Senha'), { next: 'curta', code: '12' })

    expect(await screen.findByText('A senha precisa ter pelo menos 10 caracteres.')).toBeTruthy()
    expect(screen.getByText('O código tem 6 dígitos.')).toBeTruthy()
    expect(api.callsTo(PASSWORD)).toHaveLength(0)
  })

  it('código recusado (REAUTH_FAILED): mensagem fixa; a recepção ganha a dica de pedir a redefinição', async () => {
    await renderAccount({ staff: RECEPTION, routes: { [PASSWORD]: () => apiError(401, 'REAUTH_FAILED') } })

    fill(sectionOf('Senha'))

    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('Código incorreto. Tente de novo.')).toBeTruthy()
    expect(within(alert).getByText('Sem o app? Peça à proprietária para redefinir o seu acesso.')).toBeTruthy()
  })

  it('a proprietária não vê a dica de pedir à proprietária', async () => {
    await renderAccount({ routes: { [PASSWORD]: () => apiError(401, 'REAUTH_FAILED') } })

    fill(sectionOf('Senha'))

    const alert = await screen.findByRole('alert')
    expect(within(alert).queryByText(/redefinir/)).toBeNull()
  })

  it('429: diz quanto esperar', async () => {
    await renderAccount({
      routes: { [PASSWORD]: () => apiError(429, 'TOO_MANY_ATTEMPTS', 'x', { 'Retry-After': '900' }) },
    })

    fill(sectionOf('Senha'))

    expect((await screen.findByRole('alert')).textContent).toBe('Muitas tentativas. Tente de novo em 15 minutos.')
  })

  it('o erro 422 de um campo aparece no campo', async () => {
    await renderAccount({
      routes: {
        [PASSWORD]: () =>
          json({ error: { code: 'VALIDATION_ERROR', message: 'x', details: [{ field: 'newPassword', message: 'Senha fraca.' }] } }, { status: 422 }),
      },
    })

    fill(sectionOf('Senha'))

    expect(await screen.findByText('Senha fraca.')).toBeTruthy()
  })

  it('sem conexão, o botão fica desabilitado', async () => {
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    await renderAccount()

    expect(within(sectionOf('Senha')).getByRole('button', { name: 'Trocar senha' }).hasAttribute('disabled')).toBe(true)
    expect(within(sectionOf('Sessões')).getByRole('button', { name: 'Encerrar as outras sessões' }).hasAttribute('disabled')).toBe(true)
  })
})

describe('Minha conta: códigos de recuperação e sessões', () => {
  it('gera 10 códigos novos com o código do app e os mostra uma vez, com o aviso', async () => {
    const api = await renderAccount({ routes: { [RECOVERY]: () => json({ data: { recoveryCodes: CODES } }) } })
    const section = sectionOf('Códigos de recuperação')

    fireEvent.change(within(section).getByLabelText('Código do autenticador'), { target: { value: '654321' } })
    fireEvent.click(within(section).getByRole('button', { name: 'Gerar novos códigos' }))

    await waitFor(() => expect(within(section).getAllByRole('listitem')).toHaveLength(10))
    expect(JSON.parse(api.callsTo(RECOVERY)[0][1].body)).toEqual({ code: '654321' })
    expect(within(section).getByText('Estes códigos aparecem só agora. Guarde fora do celular.')).toBeTruthy()
    expect(within(section).getByRole('button', { name: 'Copiar códigos' })).toBeTruthy()
  })

  it('encerra as outras sessões e avisa', async () => {
    const api = await renderAccount({ routes: { [REVOKE]: () => noContent() } })
    const section = sectionOf('Sessões')

    fireEvent.change(within(section).getByLabelText('Código do autenticador'), { target: { value: '654321' } })
    fireEvent.click(within(section).getByRole('button', { name: 'Encerrar as outras sessões' }))

    expect(await screen.findByText('As outras sessões foram encerradas.')).toBeTruthy()
    expect(JSON.parse(api.callsTo(REVOKE)[0][1].body)).toEqual({ code: '654321' })
  })

  it('código recusado ao gerar códigos: a lista antiga continua valendo e nada é mostrado', async () => {
    await renderAccount({ routes: { [RECOVERY]: () => apiError(401, 'REAUTH_FAILED') } })
    const section = sectionOf('Códigos de recuperação')

    fireEvent.change(within(section).getByLabelText('Código do autenticador'), { target: { value: '654321' } })
    fireEvent.click(within(section).getByRole('button', { name: 'Gerar novos códigos' }))

    expect(await within(section).findByRole('alert')).toBeTruthy()
    expect(within(section).queryAllByRole('listitem')).toHaveLength(0)
  })
})

describe('Minha conta: entrou com código de recuperação', () => {
  it('explica que as ações precisam do app e desabilita os botões (o código de recuperação nunca vale aqui)', async () => {
    await renderAccount({
      usedRecoveryCode: true,
      routes: {
        [ME]: (() => {
          let calls = 0
          return () => (++calls === 1 ? apiError(401, 'UNAUTHENTICATED') : json({ data: sessionFor(withLastLogin(OWNER)) }))
        })(),
        'POST /api/admin/auth/login': () => json({ data: loginSummary({ usedRecoveryCode: true, recoveryCodesRemaining: 3 }) }),
      },
    })

    expect(
      screen.getByText(/Você entrou com um código de recuperação\. Para trocar a senha/),
    ).toBeTruthy()
    expect(within(sectionOf('Senha')).getByRole('button', { name: 'Trocar senha' }).hasAttribute('disabled')).toBe(true)
    expect(within(sectionOf('Sessões')).getByRole('button', { name: 'Encerrar as outras sessões' }).hasAttribute('disabled')).toBe(true)
  })
})

describe('Minha conta: sair', () => {
  it('"Sair" pede ao servidor e leva a Entrar', async () => {
    await renderAccount({ routes: { [LOGOUT]: () => noContent() } })

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }))

    await waitFor(() => expect(replaceLocation).toHaveBeenCalledWith('/entrar'))
  })

  it('sem conexão, avisa e a sessão continua', async () => {
    await renderAccount({
      routes: {
        [LOGOUT]: () => {
          throw new TypeError('Failed to fetch')
        },
      },
    })

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Não foi possível sair agora. Verifique a conexão e tente de novo.',
    )
    expect(replaceLocation).not.toHaveBeenCalled()
  })
})

describe('Minha conta: foto e grade de cartões', () => {
  it('os quatro cartões ficam na grade, com a foto de perfil primeiro', async () => {
    await renderAccount()

    const grid = document.querySelector('.account-page__cards')
    const titles = [...grid.querySelectorAll(':scope > section > h2')].map((heading) => heading.textContent)

    expect(grid.className).toBe('account-page__cards card-grid')
    expect(titles).toEqual(['Foto de perfil', 'Senha', 'Códigos de recuperação', 'Sessões'])
  })

  it('os dados, o aviso e o "Sair" ficam fora da grade', async () => {
    await renderAccount()
    const grid = document.querySelector('.account-page__cards')

    expect(grid.contains(document.querySelector('dl'))).toBe(false)
    expect(grid.contains(screen.getByRole('button', { name: 'Sair' }))).toBe(false)
  })

  it('quem entrou com código de recuperação ainda troca a foto (não é uma mudança de segurança)', async () => {
    let calls = 0
    await renderAccount({
      usedRecoveryCode: true,
      routes: {
        [ME]: () => (++calls === 1 ? apiError(401, 'UNAUTHENTICATED') : json({ data: sessionFor(withLastLogin(OWNER)) })),
        'POST /api/admin/auth/login': () => json({ data: loginSummary({ usedRecoveryCode: true }) }),
      },
    })
    await screen.findByText(/Você entrou com um código de recuperação/)

    expect(screen.getByRole('button', { name: 'Escolher foto' }).disabled).toBe(false)
  })
})
