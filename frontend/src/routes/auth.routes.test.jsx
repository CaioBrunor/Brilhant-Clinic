// @vitest-environment jsdom
import {
  act,
  cleanup,
  configure,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
// Como no main.jsx: só o RouterProvider de 'react-router/dom' respeita `flushSync` na navegação.
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { routeConfig } from './routeConfig.jsx'

// As páginas entram sob demanda (lazy): com a máquina ocupada, a primeira importação de cada
// uma passa de 1 s, o tempo padrão de espera do findBy/waitFor, e o teste falhava sem defeito.
configure({ asyncUtilTimeout: 5000 })

beforeAll(() => {
  // APIs de navegador que o jsdom não implementa.
  window.scrollTo = vi.fn()
  window.matchMedia = vi.fn(() => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

// O módulo virtual do vite-plugin-pwa só existe no build.
vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, vi.fn()], updateServiceWorker: vi.fn() }),
}))

const user = { id: 1, name: 'Maria Souza', email: 'maria@example.com', phone: '+5583988081231' }

function json(body, status = 200, headers = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })
}

const meOk = () => json({ data: { user } })
const meDenied = () => json({ error: { code: 'UNAUTHENTICATED', message: 'Faça login.' } }, 401)
const wrongPassword = () =>
  json({ error: { code: 'INVALID_CREDENTIALS', message: 'E-mail ou senha incorretos.' } }, 401)

// Responde por "MÉTODO /rota". Rota sem resposta cadastrada falha o teste.
let fetchMock
const emptyAgenda = () => json({ data: { appointments: [], nextCursor: null } })

function stubApi(routes) {
  const handlers = { 'GET /api/appointments?scope=upcoming': emptyAgenda, ...routes }
  fetchMock = vi.fn(async (path, options = {}) => {
    const key = `${options.method ?? 'GET'} ${path}`
    if (!handlers[key]) {
      throw new Error(`Chamada inesperada: ${key}`)
    }
    return handlers[key](options)
  })
  vi.stubGlobal('fetch', fetchMock)
}

const postsTo = (path) =>
  fetchMock.mock.calls.filter(([url, options]) => url === path && options?.method === 'POST')

function renderApp(path) {
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

function setOnline(online) {
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(online)
}

function type(label, value) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

async function submitForm(buttonName) {
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: buttonName }))
  })
}

beforeEach(() => {
  setOnline(true)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('rota protegida (/minha-conta)', () => {
  it('mostra o carregamento enquanto a sessão é verificada', async () => {
    stubApi({ 'GET /api/auth/me': () => new Promise(() => {}) })

    renderApp('/minha-conta')

    const loading = await screen.findByText('Verificando sua sessão')
    expect(loading.closest('output')).toBeTruthy()
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
  })

  it('sem sessão, redireciona para /entrar guardando o caminho em retorno', async () => {
    stubApi({ 'GET /api/auth/me': meDenied })

    const router = renderApp('/minha-conta')

    expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/entrar')
    expect(router.state.location.search).toBe('?retorno=%2Fminha-conta')
  })

  it('com sessão restaurada pelo /me, abre Minha agenda sem pedir login', async () => {
    stubApi({ 'GET /api/auth/me': meOk })

    const router = renderApp('/minha-conta')

    expect(await screen.findByRole('heading', { level: 1, name: 'Minha agenda' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/minha-conta')
    await waitFor(() => expect(document.title).toBe('Minha agenda | Brilhant Clinic'))
  })

  it('o perfil mostra nome, e-mail (só leitura) e telefone formatado', async () => {
    stubApi({ 'GET /api/auth/me': meOk })

    renderApp('/minha-conta/perfil')

    expect(await screen.findByRole('heading', { level: 1, name: 'Perfil' })).toBeTruthy()
    expect(screen.getByLabelText('Nome completo').value).toBe('Maria Souza')
    const email = screen.getByLabelText('E-mail')
    expect(email.value).toBe('maria@example.com')
    expect(email.hasAttribute('readonly')).toBe(true)
    expect(screen.getByLabelText('Telefone (WhatsApp)').value).toBe('(83) 98808-1231')
  })

  it('quem já está logado e abre /entrar vai para a conta', async () => {
    stubApi({ 'GET /api/auth/me': meOk })

    const router = renderApp('/entrar')

    expect(await screen.findByRole('heading', { level: 1, name: 'Minha agenda' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/minha-conta')
  })

  it('sair chama o logout, volta ao início e a conta passa a exigir login', async () => {
    stubApi({
      'GET /api/auth/me': meOk,
      'POST /api/auth/logout': () => new Response(null, { status: 204 }),
    })
    const router = renderApp('/minha-conta/perfil')
    await screen.findByRole('heading', { level: 1, name: 'Perfil' })

    await submitForm('Sair')

    await waitFor(() => expect(router.state.location.pathname).toBe('/'))
    expect(postsTo('/api/auth/logout')).toHaveLength(1)
    expect(JSON.parse(postsTo('/api/auth/logout')[0][1].body)).toEqual({})

    await act(() => router.navigate('/minha-conta/perfil'))
    expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeTruthy()
  })

  it('se o logout falhar por falta de rede, avisa e mantém a sessão', async () => {
    stubApi({
      'GET /api/auth/me': meOk,
      'POST /api/auth/logout': () => {
        throw new TypeError('Failed to fetch')
      },
    })
    const router = renderApp('/minha-conta/perfil')
    await screen.findByRole('heading', { level: 1, name: 'Perfil' })

    await submitForm('Sair')

    expect((await screen.findByRole('alert')).textContent).toContain('Não foi possível sair agora')
    expect(router.state.location.pathname).toBe('/minha-conta/perfil')
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Sair' }))
  })
})

describe('login (/entrar)', () => {
  it('tem um único h1, campos rotulados com os autocomplete corretos e o título da aba', async () => {
    stubApi({ 'GET /api/auth/me': meDenied })

    renderApp('/entrar')

    expect(await screen.findAllByRole('heading', { level: 1 })).toHaveLength(1)
    const email = screen.getByLabelText('E-mail')
    expect(email.getAttribute('type')).toBe('email')
    expect(email.getAttribute('autocomplete')).toBe('username')
    const password = screen.getByLabelText('Senha')
    expect(password.getAttribute('type')).toBe('password')
    expect(password.getAttribute('autocomplete')).toBe('current-password')
    await waitFor(() => expect(document.title).toBe('Entrar | Brilhant Clinic'))
  })

  it('o botão de mostrar senha alterna o tipo do campo e o nome acessível', async () => {
    stubApi({ 'GET /api/auth/me': meDenied })
    renderApp('/entrar')
    const password = await screen.findByLabelText('Senha')

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar senha' }))
    expect(password.getAttribute('type')).toBe('text')

    fireEvent.click(screen.getByRole('button', { name: 'Ocultar senha' }))
    expect(password.getAttribute('type')).toBe('password')
  })

  it('oferece "Lembre de mim" desmarcado, "Esqueci minha senha" e o link para criar conta', async () => {
    stubApi({ 'GET /api/auth/me': meDenied })
    renderApp('/entrar?retorno=%2Fagendar')

    const remember = await screen.findByRole('checkbox', { name: 'Lembre de mim' })
    expect(remember.checked).toBe(false)
    expect(document.getElementById(remember.getAttribute('aria-describedby')).textContent).toBe(
      'Mantém você conectado por até 30 dias neste aparelho. Não use em computador compartilhado.',
    )
    expect(screen.getByRole('link', { name: 'Esqueci minha senha' }).getAttribute('href')).toBe(
      '/recuperar-senha?retorno=%2Fagendar',
    )
    expect(screen.queryByRole('link', { name: /WhatsApp/ })).toBeNull()
    expect(screen.getByRole('link', { name: 'Criar conta' }).getAttribute('href')).toBe(
      '/cadastro?retorno=%2Fagendar',
    )
  })

  it('"Lembre de mim" marcado vai no pedido de login', async () => {
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/login': () => json({ data: { user } }),
    })
    renderApp('/entrar')
    await screen.findByLabelText('E-mail')

    type('E-mail', 'maria@example.com')
    type('Senha', 'uma senha longa')
    fireEvent.click(screen.getByRole('checkbox', { name: 'Lembre de mim' }))
    await submitForm('Entrar')

    expect(await screen.findByRole('heading', { level: 1, name: 'Minha agenda' })).toBeTruthy()
    expect(JSON.parse(postsTo('/api/auth/login')[0][1].body)).toEqual({
      email: 'maria@example.com',
      password: 'uma senha longa',
      remember: true,
    })
  })

  it('validação: não envia, marca os campos inválidos e foca o primeiro', async () => {
    stubApi({ 'GET /api/auth/me': meDenied })
    renderApp('/entrar')
    await screen.findByLabelText('E-mail')

    await submitForm('Entrar')

    const email = screen.getByLabelText('E-mail')
    expect(email.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByLabelText('Senha').getAttribute('aria-invalid')).toBe('true')
    expect(document.getElementById(email.getAttribute('aria-describedby')).textContent).toBe(
      'Informe seu e-mail.',
    )
    expect(document.activeElement).toBe(email)
    expect(postsTo('/api/auth/login')).toHaveLength(0)
  })

  it('entra e vai para o caminho de retorno interno', async () => {
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/login': () => json({ data: { user } }),
    })
    const router = renderApp('/entrar?retorno=%2Fminha-conta%3Fdesde%3Dlogin')
    await screen.findByLabelText('E-mail')

    type('E-mail', 'maria@example.com')
    type('Senha', 'uma senha longa')
    await submitForm('Entrar')

    expect(await screen.findByRole('heading', { level: 1, name: 'Minha agenda' })).toBeTruthy()
    expect(router.state.location.pathname + router.state.location.search).toBe(
      '/minha-conta?desde=login',
    )
    expect(JSON.parse(postsTo('/api/auth/login')[0][1].body)).toEqual({
      email: 'maria@example.com',
      password: 'uma senha longa',
      remember: false,
    })
  })

  it.each([
    ['//evil.com'],
    ['/\\evil.com'],
    ['https://evil.com'],
    ['javascript:alert(1)'],
  ])('ignora o retorno inseguro %s e vai para /minha-conta', async (retorno) => {
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/login': () => json({ data: { user } }),
    })
    const router = renderApp(`/entrar?retorno=${encodeURIComponent(retorno)}`)
    await screen.findByLabelText('E-mail')

    type('E-mail', 'maria@example.com')
    type('Senha', 'uma senha longa')
    await submitForm('Entrar')

    expect(await screen.findByRole('heading', { level: 1, name: 'Minha agenda' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/minha-conta')
  })

  it('401: mostra a mensagem genérica num alerta, limpa a senha e foca nela', async () => {
    stubApi({ 'GET /api/auth/me': meDenied, 'POST /api/auth/login': wrongPassword })
    renderApp('/entrar')
    await screen.findByLabelText('E-mail')

    type('E-mail', 'maria@example.com')
    type('Senha', 'senha errada')
    await submitForm('Entrar')

    expect((await screen.findByRole('alert')).textContent).toBe('E-mail ou senha incorretos.')
    const password = screen.getByLabelText('Senha')
    expect(password.value).toBe('')
    expect(document.activeElement).toBe(password)
    expect(screen.getByLabelText('E-mail').value).toBe('maria@example.com')
  })

  it('um novo envio limpa o erro anterior, mesmo quando a validação do cliente falha', async () => {
    stubApi({ 'GET /api/auth/me': meDenied, 'POST /api/auth/login': wrongPassword })
    renderApp('/entrar')
    await screen.findByLabelText('E-mail')
    type('E-mail', 'maria@example.com')
    type('Senha', 'senha errada')
    await submitForm('Entrar')
    expect(await screen.findByRole('alert')).toBeTruthy()

    type('E-mail', '')
    await submitForm('Entrar')

    expect(screen.queryByRole('alert')).toBeNull()
    expect(screen.getByLabelText('E-mail').getAttribute('aria-invalid')).toBe('true')
  })

  it('422 sem campo conhecido não diz para conferir campos destacados', async () => {
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/login': () =>
        json({ error: { code: 'VALIDATION_ERROR', message: 'Dados inválidos.', details: [] } }, 422),
    })
    renderApp('/entrar')
    await screen.findByLabelText('E-mail')
    type('E-mail', 'maria@example.com')
    type('Senha', 'qualquer')
    await submitForm('Entrar')

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).not.toMatch(/destacad/)
  })

  it('429: mostra a mensagem e o tempo de espera do Retry-After', async () => {
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/login': () =>
        json(
          { error: { code: 'TOO_MANY_ATTEMPTS', message: 'Muitas tentativas.' } },
          429,
          { 'Retry-After': '900' },
        ),
    })
    renderApp('/entrar')
    await screen.findByLabelText('E-mail')

    type('E-mail', 'maria@example.com')
    type('Senha', 'qualquer')
    await submitForm('Entrar')

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Muitas tentativas. Tente novamente em 15 minutos.',
    )
  })

  it('422: mostra o erro do servidor no campo', async () => {
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/login': () =>
        json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Dados inválidos.',
              details: [{ field: 'email', message: 'Formato inválido.' }],
            },
          },
          422,
        ),
    })
    renderApp('/entrar')
    await screen.findByLabelText('E-mail')

    type('E-mail', 'maria@example.com')
    type('Senha', 'qualquer')
    await submitForm('Entrar')

    const email = await waitFor(() => {
      const field = screen.getByLabelText('E-mail')
      expect(field.getAttribute('aria-invalid')).toBe('true')
      return field
    })
    expect(document.getElementById(email.getAttribute('aria-describedby')).textContent).toBe(
      'Formato inválido.',
    )
  })

  it('servidor fora do ar: mostra uma mensagem clara', async () => {
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/login': () => {
        throw new TypeError('Failed to fetch')
      },
    })
    renderApp('/entrar')
    await screen.findByLabelText('E-mail')

    type('E-mail', 'maria@example.com')
    type('Senha', 'qualquer')
    await submitForm('Entrar')

    expect((await screen.findByRole('alert')).textContent).toMatch(/Não foi possível falar com o servidor/)
  })

  it('offline: desabilita o envio e explica que é preciso conexão', async () => {
    setOnline(false)
    stubApi({ 'GET /api/auth/me': meDenied, 'POST /api/auth/login': wrongPassword })
    renderApp('/entrar')
    await screen.findByLabelText('E-mail')

    type('E-mail', 'maria@example.com')
    type('Senha', 'uma senha longa')

    const submit = screen.getByRole('button', { name: 'Entrar' })
    expect(submit.hasAttribute('disabled')).toBe(true)
    expect(screen.getAllByRole('status').some((node) => /conectado à internet/.test(node.textContent))).toBe(
      true,
    )

    fireEvent.submit(submit.closest('form'))
    await act(async () => {})
    expect(postsTo('/api/auth/login')).toHaveLength(0)
  })
})

describe('cadastro (/cadastro)', () => {
  async function fillValidForm() {
    type('Nome completo', 'Maria Souza')
    type('E-mail', 'maria@example.com')
    type('Telefone (WhatsApp)', '(83) 98808-1231')
    type('Senha', 'uma senha longa 123')
  }

  it('tem um único h1, os autocomplete corretos e o aviso de privacidade sem caixa de "concordo"', async () => {
    stubApi({ 'GET /api/auth/me': meDenied })

    renderApp('/cadastro')

    expect(await screen.findAllByRole('heading', { level: 1 })).toHaveLength(1)
    expect(screen.getByLabelText('Nome completo').getAttribute('autocomplete')).toBe('name')
    expect(screen.getByLabelText('E-mail').getAttribute('autocomplete')).toBe('email')
    const phone = screen.getByLabelText('Telefone (WhatsApp)')
    expect(phone.getAttribute('autocomplete')).toBe('tel')
    expect(phone.getAttribute('type')).toBe('tel')
    expect(screen.getByLabelText('Senha').getAttribute('autocomplete')).toBe('new-password')

    // Aviso de privacidade num accordion, fechado por padrão.
    const toggle = screen.getByRole('button', { name: 'Política de privacidade' })
    expect(toggle.getAttribute('aria-expanded')).toBe('false')
    expect(toggle.closest('h2')).toBeTruthy()
    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-expanded')).toBe('true')
    const privacy = screen.getByRole('region', { name: 'Política de privacidade' })
    expect(toggle.getAttribute('aria-controls')).toBe(privacy.id)
    expect(privacy.textContent).toMatch(/Política de Privacidade completa em elaboração/)
    expect(within(privacy).queryByRole('link')).toBeNull()
    expect(screen.queryByRole('checkbox')).toBeNull()
    expect(screen.getByLabelText('Senha').getAttribute('aria-describedby')).toBeTruthy()
    await waitFor(() => expect(document.title).toBe('Criar conta | Brilhant Clinic'))
  })

  it('validação: marca os campos, foca o primeiro inválido e não envia', async () => {
    stubApi({ 'GET /api/auth/me': meDenied })
    renderApp('/cadastro')
    await screen.findByLabelText('Nome completo')

    type('Nome completo', 'Maria Souza')
    type('E-mail', 'maria@')
    type('Telefone (WhatsApp)', '123')
    type('Senha', 'curta')
    await submitForm('Criar conta')

    const email = screen.getByLabelText('E-mail')
    expect(screen.getByLabelText('Nome completo').getAttribute('aria-invalid')).toBeNull()
    expect(email.getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByLabelText('Telefone (WhatsApp)').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByLabelText('Senha').getAttribute('aria-invalid')).toBe('true')
    expect(document.activeElement).toBe(email)
    expect(postsTo('/api/auth/register')).toHaveLength(0)
  })

  it('telefone: a pessoa digita só os números e o campo põe parênteses, espaço e hífen', async () => {
    stubApi({ 'GET /api/auth/me': meDenied })
    renderApp('/cadastro')
    await screen.findByLabelText('Nome completo')
    const phone = screen.getByLabelText('Telefone (WhatsApp)')
    expect(document.getElementById(phone.getAttribute('aria-describedby')).textContent).toBe(
      'Digite só os números, com DDD.',
    )

    type('Telefone (WhatsApp)', '83988081231')

    expect(phone.value).toBe('(83) 98808-1231')
  })

  it('recusa senha com emojis acima de 72 bytes e explica o motivo', async () => {
    stubApi({ 'GET /api/auth/me': meDenied })
    renderApp('/cadastro')
    await screen.findByLabelText('Nome completo')

    type('Nome completo', 'Maria Souza')
    type('E-mail', 'maria@example.com')
    type('Telefone (WhatsApp)', '(83) 98808-1231')
    type('Senha', '😀'.repeat(19))
    await submitForm('Criar conta')

    const password = screen.getByLabelText('Senha')
    expect(password.getAttribute('aria-invalid')).toBe('true')
    const describedBy = password.getAttribute('aria-describedby').split(' ')
    const messages = describedBy.map((id) => document.getElementById(id).textContent).join(' ')
    expect(messages).toMatch(/Senha longa demais/)
    expect(postsTo('/api/auth/register')).toHaveLength(0)
  })

  it('sucesso: mostra a mensagem neutra no login, com o e-mail preenchido, sem entrar sozinho', async () => {
    const neutral = 'Cadastro recebido. Entre com seu e-mail e senha.'
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/register': () => json({ data: { message: neutral } }, 202),
    })
    const router = renderApp('/cadastro')
    await screen.findByLabelText('Nome completo')

    await fillValidForm()
    await submitForm('Criar conta')

    expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/entrar')
    expect(screen.getByText(neutral).closest('[role="status"]')).toBeTruthy()
    // O e-mail e o aviso não ficam no histórico: ao recarregar, não voltam.
    await waitFor(() => expect(router.state.location.state).toBeNull())
    expect(router.state.location.pathname).toBe('/entrar')
    expect(screen.getByText(neutral)).toBeTruthy()
    expect(screen.getByLabelText('E-mail').value).toBe('maria@example.com')
    expect(screen.getByLabelText('E-mail').value).toBe('maria@example.com')
    expect(screen.getByLabelText('Senha').value).toBe('')
    expect(postsTo('/api/auth/login')).toHaveLength(0)
    expect(JSON.parse(postsTo('/api/auth/register')[0][1].body)).toEqual({
      name: 'Maria Souza',
      email: 'maria@example.com',
      phone: '(83) 98808-1231',
      password: 'uma senha longa 123',
    })
  })

  it('um novo envio limpa o erro do servidor anterior', async () => {
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/register': () =>
        json({ error: { code: 'TOO_MANY_REQUESTS', message: 'Muitas tentativas.' } }, 429),
    })
    renderApp('/cadastro')
    await screen.findByLabelText('Nome completo')
    await fillValidForm()
    await submitForm('Criar conta')
    expect(await screen.findByRole('alert')).toBeTruthy()

    type('Nome completo', '')
    await submitForm('Criar conta')

    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('422: mostra o erro do servidor no campo do telefone', async () => {
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/register': () =>
        json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Dados inválidos.',
              details: [{ field: 'phone', message: 'Informe um telefone brasileiro válido, com DDD.' }],
            },
          },
          422,
        ),
    })
    renderApp('/cadastro')
    await screen.findByLabelText('Nome completo')

    await fillValidForm()
    await submitForm('Criar conta')

    const phone = await waitFor(() => {
      const field = screen.getByLabelText('Telefone (WhatsApp)')
      expect(field.getAttribute('aria-invalid')).toBe('true')
      return field
    })
    expect(
      phone
        .getAttribute('aria-describedby')
        .split(' ')
        .map((id) => document.getElementById(id).textContent)
        .join(' '),
    ).toMatch(/telefone brasileiro válido/)
    expect(document.activeElement).toBe(phone)
  })

  it('429: mostra o tempo de espera', async () => {
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/register': () =>
        json(
          { error: { code: 'TOO_MANY_REQUESTS', message: 'Muitas tentativas.' } },
          429,
          { 'Retry-After': '120' },
        ),
    })
    renderApp('/cadastro')
    await screen.findByLabelText('Nome completo')

    await fillValidForm()
    await submitForm('Criar conta')

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Muitas tentativas. Tente novamente em 2 minutos.',
    )
  })

  it('offline: desabilita o envio e não chama a API', async () => {
    setOnline(false)
    stubApi({ 'GET /api/auth/me': meDenied })
    renderApp('/cadastro')
    await screen.findByLabelText('Nome completo')

    await fillValidForm()

    const submit = screen.getByRole('button', { name: 'Criar conta' })
    expect(submit.hasAttribute('disabled')).toBe(true)
    expect(screen.getAllByRole('status').some((node) => /conectado à internet/.test(node.textContent))).toBe(
      true,
    )

    fireEvent.submit(submit.closest('form'))
    await act(async () => {})
    expect(fetchMock.mock.calls.filter(([, options]) => options?.method === 'POST')).toHaveLength(0)
  })
})

describe('recuperar senha (/recuperar-senha)', () => {
  const sentMessage =
    'Se houver uma conta com este e-mail, enviamos um código de 6 dígitos. Ele vale por 15 minutos.'
  const codeSent = () => json({ data: { message: sentMessage } }, 202)

  async function requestCode(email = 'maria@example.com') {
    await screen.findByLabelText('E-mail')
    type('E-mail', email)
    await submitForm('Enviar código')
    return screen.findByLabelText('Código')
  }

  it('passo 1: envia o e-mail, mostra o aviso neutro e passa ao código, com foco nele', async () => {
    stubApi({ 'GET /api/auth/me': meDenied, 'POST /api/auth/password-reset/request': codeSent })
    renderApp('/recuperar-senha')

    expect(await screen.findByRole('heading', { level: 1, name: 'Recuperar senha' })).toBeTruthy()
    const code = await requestCode()

    expect(JSON.parse(postsTo('/api/auth/password-reset/request')[0][1].body)).toEqual({
      email: 'maria@example.com',
    })
    expect(screen.getByText(sentMessage).closest('[role="status"]')).toBeTruthy()
    expect(screen.getByText('maria@example.com').tagName).toBe('STRONG')
    expect(code.getAttribute('inputmode')).toBe('numeric')
    expect(code.getAttribute('autocomplete')).toBe('one-time-code')
    expect(screen.getByLabelText('Nova senha').getAttribute('autocomplete')).toBe('new-password')
    await waitFor(() => expect(document.activeElement).toBe(code))
    await waitFor(() => expect(document.title).toBe('Recuperar senha | Brilhant Clinic'))
  })

  it('leva o e-mail digitado no login e o retira do histórico', async () => {
    stubApi({ 'GET /api/auth/me': meDenied })
    const router = renderApp('/entrar')
    await screen.findByLabelText('E-mail')

    type('E-mail', 'maria@example.com')
    fireEvent.click(screen.getByRole('link', { name: 'Esqueci minha senha' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Recuperar senha' })).toBeTruthy()
    expect(screen.getByLabelText('E-mail').value).toBe('maria@example.com')
    await waitFor(() => expect(router.state.location.state).toBeNull())
    expect(router.state.location.pathname).toBe('/recuperar-senha')
  })

  it('sem envio de e-mail no servidor (503): avisa e oferece o WhatsApp da clínica', async () => {
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/password-reset/request': () =>
        json({ error: { code: 'MAIL_UNAVAILABLE', message: 'Indisponível.' } }, 503),
    })
    renderApp('/recuperar-senha')
    await screen.findByLabelText('E-mail')

    type('E-mail', 'maria@example.com')
    await submitForm('Enviar código')

    expect((await screen.findByRole('alert')).textContent).toMatch(
      /recuperação de senha por e-mail está indisponível/,
    )
    const whatsapp = screen.getByRole('link', { name: /Fale com a clínica pelo WhatsApp/ })
    expect(whatsapp.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/5583988081231\?text=/)
    expect(whatsapp.getAttribute('rel')).toContain('noopener')
    expect(screen.queryByLabelText('Código')).toBeNull()
  })

  it('código inválido ou vencido (400): marca e limpa o campo do código', async () => {
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/password-reset/request': codeSent,
      'POST /api/auth/password-reset/confirm': () =>
        json({ error: { code: 'INVALID_RESET_CODE', message: 'Código inválido.' } }, 400),
    })
    renderApp('/recuperar-senha')
    await requestCode()

    type('Código', '123456')
    type('Nova senha', 'uma senha nova 123')
    await submitForm('Salvar nova senha')

    const code = screen.getByLabelText('Código')
    await waitFor(() => expect(code.getAttribute('aria-invalid')).toBe('true'))
    expect(code.value).toBe('')
    expect(document.getElementById(code.getAttribute('aria-describedby').split(' ').at(-1)).textContent).toBe(
      'Código inválido ou expirado. Confira o código ou peça um novo.',
    )
  })

  it('validação: não envia código com menos de 6 dígitos nem senha curta', async () => {
    stubApi({ 'GET /api/auth/me': meDenied, 'POST /api/auth/password-reset/request': codeSent })
    renderApp('/recuperar-senha')
    await requestCode()

    type('Código', '123')
    type('Nova senha', 'curta')
    await submitForm('Salvar nova senha')

    expect(screen.getByLabelText('Código').getAttribute('aria-invalid')).toBe('true')
    expect(screen.getByLabelText('Nova senha').getAttribute('aria-invalid')).toBe('true')
    expect(postsTo('/api/auth/password-reset/confirm')).toHaveLength(0)
  })

  it('sucesso: volta ao login com o aviso e o e-mail preenchido, sem entrar sozinho', async () => {
    const done = 'Senha alterada. Entre com a nova senha.'
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/password-reset/request': codeSent,
      'POST /api/auth/password-reset/confirm': () => json({ data: { message: done } }),
    })
    const router = renderApp('/recuperar-senha?retorno=%2Fagendar')
    await requestCode()

    // Colado com espaço, como às vezes vem do e-mail: os espaços saem antes do envio.
    type('Código', '012 345')
    type('Nova senha', 'uma senha nova 123')
    await submitForm('Salvar nova senha')

    expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeTruthy()
    expect(router.state.location.pathname + router.state.location.search).toBe(
      '/entrar?retorno=%2Fagendar',
    )
    expect(screen.getByText(done).closest('[role="status"]')).toBeTruthy()
    expect(screen.getByLabelText('E-mail').value).toBe('maria@example.com')
    expect(JSON.parse(postsTo('/api/auth/password-reset/confirm')[0][1].body)).toEqual({
      email: 'maria@example.com',
      code: '012345',
      password: 'uma senha nova 123',
    })
    expect(postsTo('/api/auth/login')).toHaveLength(0)
  })

  it('reenvia o código e permite voltar para trocar o e-mail', async () => {
    stubApi({ 'GET /api/auth/me': meDenied, 'POST /api/auth/password-reset/request': codeSent })
    renderApp('/recuperar-senha')
    await requestCode()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reenviar código' }))
    })
    expect(postsTo('/api/auth/password-reset/request')).toHaveLength(2)
    expect(await screen.findByText(sentMessage)).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Usar outro e-mail' }))
    const email = screen.getByLabelText('E-mail')
    expect(email.value).toBe('maria@example.com')
    expect(screen.queryByLabelText('Código')).toBeNull()
    // O botão clicado sumiu: o foco vai para o campo de e-mail, e não para o <body>.
    await waitFor(() => expect(document.activeElement).toBe(email))
  })

  it('"Já tenho um código" abre o passo 2 sem pedir outro código', async () => {
    stubApi({ 'GET /api/auth/me': meDenied })
    renderApp('/recuperar-senha')
    await screen.findByLabelText('E-mail')

    type('E-mail', 'maria@example.com')
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Já tenho um código' }))
    })

    expect(await screen.findByLabelText('Código')).toBeTruthy()
    expect(screen.getByText('maria@example.com').tagName).toBe('STRONG')
    expect(screen.queryByText(sentMessage)).toBeNull()
    expect(postsTo('/api/auth/password-reset/request')).toHaveLength(0)
  })

  it('"Já tenho um código" também exige um e-mail válido', async () => {
    stubApi({ 'GET /api/auth/me': meDenied })
    renderApp('/recuperar-senha')
    await screen.findByLabelText('E-mail')

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Já tenho um código' }))
    })

    expect(screen.getByLabelText('E-mail').getAttribute('aria-invalid')).toBe('true')
    expect(screen.queryByLabelText('Código')).toBeNull()
  })

  it('429 no pedido: mostra o tempo de espera', async () => {
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/password-reset/request': () =>
        json(
          { error: { code: 'TOO_MANY_ATTEMPTS', message: 'Muitas tentativas.' } },
          429,
          { 'Retry-After': '3600' },
        ),
    })
    renderApp('/recuperar-senha')
    await screen.findByLabelText('E-mail')

    type('E-mail', 'maria@example.com')
    await submitForm('Enviar código')

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Muitas tentativas. Tente novamente em 1 hora.',
    )
    expect(screen.queryByLabelText('Código')).toBeNull()
  })

  it('falha ao reenviar: tira o aviso de envio e mostra o erro', async () => {
    let calls = 0
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/password-reset/request': () => {
        calls += 1
        return calls === 1
          ? codeSent()
          : json({ error: { code: 'TOO_MANY_ATTEMPTS', message: 'Muitas.' } }, 429, {
              'Retry-After': '120',
            })
      },
    })
    renderApp('/recuperar-senha')
    await requestCode()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Reenviar código' }))
    })

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Muitas tentativas. Tente novamente em 2 minutos.',
    )
    expect(screen.queryByText(sentMessage)).toBeNull()
  })

  it('422 do servidor na senha nova (igual aos dados da conta): mostra o erro no campo', async () => {
    stubApi({
      'GET /api/auth/me': meDenied,
      'POST /api/auth/password-reset/request': codeSent,
      'POST /api/auth/password-reset/confirm': () =>
        json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Dados inválidos.',
              details: [{ field: 'password', message: 'A senha não pode ser igual aos seus dados.' }],
            },
          },
          422,
        ),
    })
    renderApp('/recuperar-senha')
    await requestCode()

    type('Código', '123456')
    type('Nova senha', 'maria@example.com')
    await submitForm('Salvar nova senha')

    const password = screen.getByLabelText('Nova senha')
    await waitFor(() => expect(password.getAttribute('aria-invalid')).toBe('true'))
    expect(screen.getByText('A senha não pode ser igual aos seus dados.')).toBeTruthy()
    expect(screen.getByLabelText('Código').value).toBe('123456')
  })

  it('offline: desabilita o envio do código e não chama a API', async () => {
    setOnline(false)
    stubApi({ 'GET /api/auth/me': meDenied })
    renderApp('/recuperar-senha')
    await screen.findByLabelText('E-mail')

    type('E-mail', 'maria@example.com')

    const submit = screen.getByRole('button', { name: 'Enviar código' })
    expect(submit.hasAttribute('disabled')).toBe(true)
    fireEvent.submit(submit.closest('form'))
    await act(async () => {})
    expect(postsTo('/api/auth/password-reset/request')).toHaveLength(0)
  })

  it('quem já está logado vai para a conta', async () => {
    stubApi({ 'GET /api/auth/me': meOk })
    const router = renderApp('/recuperar-senha')

    expect(await screen.findByRole('heading', { level: 1, name: 'Minha agenda' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/minha-conta')
  })
})
