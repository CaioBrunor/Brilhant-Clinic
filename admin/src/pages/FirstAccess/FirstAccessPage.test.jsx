// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { StrictMode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { apiError, json, stubApi } from '../../test/api.js'
import { FirstAccessPage } from './FirstAccessPage.jsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const TOKEN = 'a'.repeat(43)
const START = 'POST /api/admin/setup/start'
const COMPLETE = 'POST /api/admin/setup/complete'
const SECRET = 'JBSWY3DPEHPK3PXP'
const URI = `otpauth://totp/Painel:maria%40clinica.test?secret=${SECRET}`
const CODES = Array.from({ length: 10 }, (_, index) => `ABCDE-0000${index}`)

const started = () =>
  json({ data: { staff: { name: 'Maria Souza', email: 'maria@clinica.test' }, totp: { secret: SECRET, otpauthUri: URI } } })

function renderPage({ hash = `#convite=${TOKEN}`, routes = {}, strict = false } = {}) {
  const api = stubApi({ [START]: started, ...routes })
  const router = createMemoryRouter(
    [
      { path: '/primeiro-acesso', element: <FirstAccessPage /> },
      { path: '/entrar', element: <p>entrar</p> },
    ],
    { initialEntries: [`/primeiro-acesso${hash}`] },
  )
  const tree = <RouterProvider router={router} />
  render(strict ? <StrictMode>{tree}</StrictMode> : tree)
  return { api, router }
}

const heading = () => screen.getByRole('heading', { level: 1 })

async function reachPasswordStep() {
  fireEvent.click(await screen.findByRole('button', { name: 'Continuar' }))
  return screen.findByRole('heading', { level: 1, name: 'Crie sua senha' })
}

function fillPassword(password = 'senha-bem-longa', confirm = password) {
  fireEvent.change(screen.getByLabelText('Nova senha'), { target: { value: password } })
  fireEvent.change(screen.getByLabelText('Confirmar a senha'), { target: { value: confirm } })
  fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
}

describe('Primeiro acesso: o convite', () => {
  it('lê o convite do fragmento, apaga-o da barra e confirma para quem é', async () => {
    const { api, router } = renderPage()

    expect(await screen.findByText('Este convite é para Maria Souza (maria@clinica.test). Se não for você, feche esta página.')).toBeTruthy()
    expect(JSON.parse(api.callsTo(START)[0][1].body)).toEqual({ token: TOKEN })
    expect(router.state.location.hash).toBe('')
    expect(screen.getByText('Passo 1 de 4')).toBeTruthy()
    await waitFor(() => expect(document.title).toBe('Primeiro acesso · Painel Brilhant Clinic'))
  })

  it('chama o servidor uma vez só, mesmo no modo estrito do React (cada chamada gera outro segredo)', async () => {
    const { api } = renderPage({ strict: true })

    await screen.findByRole('button', { name: 'Continuar' })
    expect(api.callsTo(START)).toHaveLength(1)
  })

  it.each([
    ['sem convite', ''],
    ['convite curto demais', '#convite=abc'],
    ['convite com caracteres estranhos', '#convite=<script>alert(1)</script>aaaaaaaaaaaa'],
    ['outro fragmento', '#token=' + 'a'.repeat(43)],
  ])('%s: "Este link não vale mais" e nada é pedido ao servidor', async (_label, hash) => {
    const { api } = renderPage({ hash })

    expect(await screen.findByRole('heading', { level: 1, name: 'Este link não vale mais' })).toBeTruthy()
    expect(screen.getByText('Ele venceu ou já foi usado. Peça um novo à proprietária.')).toBeTruthy()
    expect(api.callsTo(START)).toHaveLength(0)
  })

  it.each([
    ['curto demais', '#convite=abc'],
    ['com caracteres estranhos', '#convite=<script>alert(1)</script>aaaaaaaaaaaa'],
  ])('convite %s: o fragmento também sai da barra de endereço', async (_label, hash) => {
    const { router } = renderPage({ hash })

    await screen.findByRole('heading', { level: 1, name: 'Este link não vale mais' })

    expect(router.state.location.hash).toBe('')
  })

  it('convite recusado pelo servidor (errado, vencido ou usado) leva ao mesmo aviso', async () => {
    renderPage({ routes: { [START]: () => apiError(400, 'INVALID_SETUP_TOKEN') } })

    expect(await screen.findByRole('heading', { level: 1, name: 'Este link não vale mais' })).toBeTruthy()
  })

  it('servidor fora do ar: avisa e deixa tentar de novo com o mesmo convite', async () => {
    let up = false
    const { api } = renderPage({
      routes: { [START]: () => (up ? started() : new Response('x', { status: 502 })) },
    })

    expect(await screen.findByRole('alert')).toBeTruthy()
    up = true
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByRole('button', { name: 'Continuar' })).toBeTruthy()
    expect(JSON.parse(api.callsTo(START)[1][1].body)).toEqual({ token: TOKEN })
  })

  it('enquanto o convite carrega, diz o que carrega', () => {
    renderPage({ routes: { [START]: () => new Promise(() => {}) } })

    expect(screen.getByText('Carregando o convite')).toBeTruthy()
  })
})

describe('Primeiro acesso: senha', () => {
  it('o foco vai ao título do passo e o passo é dito em texto', async () => {
    renderPage()
    await reachPasswordStep()

    expect(document.activeElement).toBe(heading())
    expect(screen.getByText('Passo 2 de 4')).toBeTruthy()
  })

  it.each([
    ['curta', 'curta', 'A senha precisa ter pelo menos 10 caracteres.'],
    ['igual ao e-mail', 'maria@clinica.test', 'A senha não pode ser igual ao seu nome nem ao seu e-mail.'],
  ])('senha %s é recusada no campo', async (_label, password, message) => {
    renderPage()
    await reachPasswordStep()

    fillPassword(password)

    expect(await screen.findByText(message)).toBeTruthy()
    expect(screen.getByRole('heading', { level: 1, name: 'Crie sua senha' })).toBeTruthy()
  })

  it('confirmação diferente é recusada', async () => {
    renderPage()
    await reachPasswordStep()

    fillPassword('senha-bem-longa', 'senha-bem-longo')

    expect(await screen.findByText('As senhas não são iguais.')).toBeTruthy()
  })
})

describe('Primeiro acesso: autenticador e códigos', () => {
  async function reachAuthenticatorStep(routes) {
    const page = renderPage({ routes })
    await reachPasswordStep()
    fillPassword()
    await screen.findByRole('heading', { level: 1, name: 'Configure o autenticador' })
    return page
  }

  it('mostra a chave em grupos de 4 e o link; sem câmera no celular, não há QR', async () => {
    await reachAuthenticatorStep()

    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Abrir no app autenticador' }).getAttribute('href')).toBe(URI)
    expect(screen.getByText('Passo 3 de 4')).toBeTruthy()
    expect(document.querySelector('img[src^="data:"]')).toBeNull()
  })

  // O jsdom não tem matchMedia: este imita a largura da janela (md = 48rem), como no teste do componente.
  function setViewport(wide) {
    vi.stubGlobal('matchMedia', (query) => ({
      matches: query === '(min-width: 48rem)' ? wide : false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }))
  }

  const startedWith = (otpauthUri) =>
    json({ data: { staff: { name: 'Maria Souza', email: 'maria@clinica.test' }, totp: { secret: SECRET, otpauthUri } } })

  it('numa tela larga, o QR é uma imagem data: com texto alternativo, ao lado da chave e do link', async () => {
    setViewport(true)
    await reachAuthenticatorStep()

    const qr = screen.getByRole('img', { name: 'QR code para configurar o app autenticador' })
    expect(qr.getAttribute('src')).toMatch(/^data:image\/svg\+xml,/)
    expect(qr.getAttribute('alt')).not.toContain(SECRET)
    expect(screen.getByRole('link', { name: 'Abrir no app autenticador' }).getAttribute('href')).toBe(URI)
  })

  it.each([
    ['endereço web', 'https://exemplo.test/otpauth://totp/x'],
    ['esquema de script', 'javascript:alert(1)'],
    ['outro tipo de OTP', 'otpauth://hotp/x?secret=ABC'],
  ])('%s vindo do servidor: nem QR nem link, só a chave para digitar', async (_label, uri) => {
    setViewport(true)
    await reachAuthenticatorStep({ [START]: () => startedWith(uri) })

    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeTruthy()
    expect(screen.queryByRole('img', { name: /QR code/ })).toBeNull()
    expect(document.querySelector('img[src^="data:"]')).toBeNull()
    expect(screen.queryByRole('link', { name: 'Abrir no app autenticador' })).toBeNull()
    expect(document.querySelector('a[href^="javascript:"], a[href^="https://exemplo"], a[href^="otpauth://hotp"]')).toBeNull()
  })

  it('código errado: mostra o aviso e fica no passo', async () => {
    await reachAuthenticatorStep({ [COMPLETE]: () => apiError(400, 'INVALID_TOTP_CODE') })

    fireEvent.change(screen.getByLabelText('Código de 6 dígitos'), { target: { value: '000000' } })
    fireEvent.click(screen.getByRole('button', { name: 'Concluir configuração' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'O código não confere. Confira a hora do celular e tente de novo.',
    )
    expect(screen.getByRole('heading', { level: 1, name: 'Configure o autenticador' })).toBeTruthy()
  })

  it('código com menos de 6 dígitos é recusado antes de enviar', async () => {
    const { api } = await reachAuthenticatorStep()

    fireEvent.change(screen.getByLabelText('Código de 6 dígitos'), { target: { value: '123' } })
    fireEvent.click(screen.getByRole('button', { name: 'Concluir configuração' }))

    expect(await screen.findByText('O código tem 6 dígitos.')).toBeTruthy()
    expect(api.callsTo(COMPLETE)).toHaveLength(0)
  })

  it('conclui: envia convite, senha e código, mostra os 10 códigos e só libera o login depois de marcar', async () => {
    const { api, router } = await reachAuthenticatorStep({
      [COMPLETE]: () => json({ data: { recoveryCodes: CODES } }),
    })

    fireEvent.change(screen.getByLabelText('Código de 6 dígitos'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Concluir configuração' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Guarde os códigos' })).toBeTruthy()
    expect(JSON.parse(api.callsTo(COMPLETE)[0][1].body)).toEqual({
      token: TOKEN,
      password: 'senha-bem-longa',
      code: '123456',
    })
    expect(screen.getAllByRole('listitem').map((item) => item.textContent)).toEqual(CODES)
    expect(screen.getByText('Passo 4 de 4')).toBeTruthy()

    const goToLogin = screen.getByRole('button', { name: 'Ir para o login' })
    expect(goToLogin.hasAttribute('disabled')).toBe(true)

    fireEvent.click(screen.getByLabelText('Guardei os códigos'))
    expect(goToLogin.hasAttribute('disabled')).toBe(false)
    fireEvent.click(goToLogin)

    await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'))
    expect(router.state.location.search).toBe('?motivo=primeiro-acesso')
  })

  it('os códigos só existem na tela do último passo: sem "Voltar" e nada guardado no navegador', async () => {
    await reachAuthenticatorStep({ [COMPLETE]: () => json({ data: { recoveryCodes: CODES } }) })

    fireEvent.change(screen.getByLabelText('Código de 6 dígitos'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Concluir configuração' }))
    await screen.findByRole('heading', { level: 1, name: 'Guarde os códigos' })

    expect(screen.queryByRole('button', { name: 'Voltar' })).toBeNull()
    expect(screen.getByText(/aparecem só agora/)).toBeTruthy()
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('senha recusada pelo servidor (422) volta ao passo da senha com o aviso', async () => {
    await reachAuthenticatorStep({
      [COMPLETE]: () =>
        json({ error: { code: 'VALIDATION_ERROR', message: 'x', details: [{ field: 'password', message: 'Senha fraca.' }] } }, { status: 422 }),
    })

    fireEvent.change(screen.getByLabelText('Código de 6 dígitos'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Concluir configuração' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Crie sua senha' })).toBeTruthy()
    expect(screen.getByText('Senha fraca.')).toBeTruthy()
  })

  it('convite que venceu no meio do caminho leva ao aviso de link inválido', async () => {
    await reachAuthenticatorStep({ [COMPLETE]: () => apiError(400, 'INVALID_SETUP_TOKEN') })

    fireEvent.change(screen.getByLabelText('Código de 6 dígitos'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Concluir configuração' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Este link não vale mais' })).toBeTruthy()
  })

  it('429: diz quanto esperar', async () => {
    await reachAuthenticatorStep({
      [COMPLETE]: () => apiError(429, 'TOO_MANY_REQUESTS', 'x', { 'Retry-After': '600' }),
    })

    fireEvent.change(screen.getByLabelText('Código de 6 dígitos'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Concluir configuração' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Muitas tentativas. Tente de novo em 10 minutos.')
  })

  it('"Voltar", no passo 3, leva de novo à senha', async () => {
    await reachAuthenticatorStep()

    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Crie sua senha' })).toBeTruthy()
  })
})
