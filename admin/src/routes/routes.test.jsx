// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { DOCK_QUERY, RAIL_QUERY } from '../layouts/shellQueries.js'
import { StaffAuthProvider } from '../contexts/StaffAuthContext.jsx'
import { apiError, json, noContent, OWNER, RECEPTION, sessionFor, stubApi } from '../test/api.js'
import { apiRequest } from '../services/apiClient.js'
import { replaceLocation } from '../utils/navigation.js'
import { dashboardData } from '../test/sales.js'
import { routeConfig } from './routeConfig.jsx'

vi.mock('../utils/navigation.js', async (importOriginal) => ({
  ...(await importOriginal()),
  replaceLocation: vi.fn(),
}))

// O jsdom não implementa o <dialog> modal nem matchMedia: estes imitam o navegador.
// As telas são carregadas sob demanda e o roteador não mostra NADA até a tela da rota chegar. Na
// primeira vez, importar e transformar cada módulo leva tempo (muito, com a máquina ocupada) e
// entrava na conta do tempo limite de cada teste. Aqui eles são carregados antes, uma vez.
beforeAll(async () => {
  await Promise.all([
    import('../pages/Login/LoginPage.jsx'),
    import('../pages/FirstAccess/FirstAccessPage.jsx'),
    import('../pages/Account/AccountPage.jsx'),
    import('../pages/Agenda/AgendaPage.jsx'),
    import('../pages/Requests/RequestsPage.jsx'),
    import('../pages/NewAppointment/NewAppointmentPage.jsx'),
    import('../pages/Blocks/BlocksPage.jsx'),
    import('../pages/Finance/FinancePage.jsx'),
    import('../pages/Indicators/IndicatorsPage.jsx'),
    import('../pages/Sales/SalesPage.jsx'),
    import('../pages/Stock/StockPage.jsx'),
    import('../pages/Team/TeamPage.jsx'),
    import('../pages/Audit/AuditPage.jsx'),
    import('../pages/Settings/SettingsPage.jsx'),
    import('../pages/NotFound/NotFoundPage.jsx'),
    import('../pages/Anamnesis/AnamnesisPage.jsx'),
    import('../pages/Anamnesis/RecordPrintPage.jsx'),
    import('../pages/Anamnesis/TemplatePrintPage.jsx'),
  ])

  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.mocked(replaceLocation).mockClear()
})

const ME = 'GET /api/admin/auth/me'

// A barra de topo é o primeiro `banner`. O `<header>` de cada dia da agenda, dentro de uma `<section>`,
// não é um banner para o navegador, mas a biblioteca de teste o conta quando a agenda já carregou:
// pedir "o" banner dependia de a agenda ainda estar carregando.
const topbar = () => screen.getAllByRole('banner')[0]

// Larga (desktop): trilho, dock e as telas em tabela. Estreita (celular): a barra segmentada e as telas em lista.
const WIDE_QUERIES = new Set([RAIL_QUERY, DOCK_QUERY, '(min-width: 64rem)'])

// `'tablet'`: de 701 a 1050 px (dock e avatar, sem trilho; as telas já em lista).
function setViewport(width) {
  vi.stubGlobal('matchMedia', (query) => ({
    matches: width === 'tablet' ? query === DOCK_QUERY : width && WIDE_QUERIES.has(query),
    addEventListener: () => {},
    removeEventListener: () => {},
  }))
}

function renderApp(path, { staff, desktop = true, routes = {} } = {}) {
  setViewport(desktop)
  const api = stubApi({
    [ME]: () => (staff ? json({ data: sessionFor(staff) }) : apiError(401, 'UNAUTHENTICATED')),
    // O que o layout e a Agenda pedem por padrão (as telas têm os próprios testes).
    'GET /api/admin/appointments/pending-count': () => json({ data: { requested: 0, pendingApproval: 0, awaitingOutcome: 0 } }),
    'GET /api/admin/appointments': () => json({ data: { appointments: [] } }),
    'GET /api/admin/blocks': () => json({ data: { blocks: [] } }),
    'GET /api/admin/finance/entries': () => json({ data: { entries: [], nextCursor: null } }),
    'GET /api/admin/finance/appointments/missing-income': () => json({ data: { appointments: [], nextCursor: null } }),
    'GET /api/admin/finance/categories': () => json({ data: { categories: [] } }),
    'GET /api/admin/staff': () => json({ data: { staff: [] } }),
    'GET /api/admin/audit': () => json({ data: { events: [], nextCursor: null } }),
    'GET /api/admin/settings/services': () => json({ data: { services: [] } }),
    'GET /api/admin/professionals': () => json({ data: { professionals: [{ id: 'p1', name: 'Brunna Emanuelly' }] } }),
    'GET /api/admin/settings/working-hours': () => json({ data: { periods: [] } }),
    ...routes,
  })
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] })
  render(
    <StaffAuthProvider>
      <RouterProvider router={router} />
    </StaffAuthProvider>,
  )
  return { api, router }
}

describe('guarda de sessão', () => {
  it.each(['/', '/agenda', '/conta', '/financeiro', '/vendas', '/qualquer-coisa'])(
    'sem sessão, %s leva a Entrar',
    async (path) => {
      const { router } = renderApp(path)

      await waitFor(() => expect(router.state.location.pathname).toBe('/entrar'))
      expect(await screen.findByLabelText('E-mail')).toBeTruthy()
    },
  )

  it('enquanto a sessão carrega, mostra só "Verificando sua sessão" (nenhum dado privado)', async () => {
    setViewport(true)
    stubApi({ [ME]: () => new Promise(() => {}) })
    const router = createMemoryRouter(routeConfig, { initialEntries: ['/agenda'] })
    render(
      <StaffAuthProvider>
        <RouterProvider router={router} />
      </StaffAuthProvider>,
    )

    expect(await screen.findByText('Verificando sua sessão')).toBeTruthy()
    await waitFor(() => expect(document.title).toBe('Verificando sua sessão · Painel Brilhant Clinic'))
    expect(screen.queryByRole('navigation')).toBeNull()
  })

  it('servidor fora do ar: avisa e oferece tentar de novo', async () => {
    let up = false
    renderApp('/agenda', {
      routes: { [ME]: () => (up ? json({ data: sessionFor(OWNER) }) : new Response('x', { status: 502 })) },
    })

    expect(await screen.findByText('Não foi possível verificar sua sessão.')).toBeTruthy()
    up = true
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Agenda' })).toBeTruthy()
  })
})

describe('limite de requisições ao conferir a sessão', () => {
  it('429: diz que houve pedidos demais e quanto esperar, no lugar da mensagem genérica', async () => {
    renderApp('/agenda', {
      routes: { [ME]: () => apiError(429, 'TOO_MANY_REQUESTS', 'Limite.', { 'Retry-After': '445' }) },
    })

    expect(await screen.findByText('Muitos pedidos em pouco tempo. Tente de novo em 8 minutos.')).toBeTruthy()
    expect(screen.queryByText('Não foi possível verificar sua sessão.')).toBeNull()
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeTruthy()
  })
})

describe('entrar e a primeira tela', () => {
  it('depois de entrar, a agenda abre com o aviso de último acesso e de entradas recusadas', async () => {
    let loggedIn = false
    renderApp('/entrar', {
      routes: {
        [ME]: () => (loggedIn ? json({ data: sessionFor(OWNER) }) : apiError(401, 'UNAUTHENTICATED')),
        'POST /api/admin/auth/login': () => {
          loggedIn = true
          return json({
            data: {
              staff: OWNER,
              previousLoginAt: '2026-11-23T21:40:00.000Z',
              failedLoginsSinceLastLogin: 2,
              usedRecoveryCode: false,
            },
          })
        },
      },
    })

    fireEvent.change(await screen.findByLabelText('E-mail'), { target: { value: 'brunna@clinica.test' } })
    fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'segredo-longo' } })
    fireEvent.change(screen.getByLabelText('Código do autenticador'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Entrar' }))

    expect(await screen.findByRole('heading', { level: 1, name: 'Agenda' })).toBeTruthy()
    expect(screen.getByText('Último acesso: 23/11/2026 às 18:40.')).toBeTruthy()
    expect(screen.getByText('Desde então, 2 tentativas de entrada recusadas nesta conta.')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }))
    expect(screen.queryByText(/Último acesso/)).toBeNull()
  })
})

describe('contador de pendências', () => {
  const withPending = { 'GET /api/admin/appointments/pending-count': () => json({ data: { requested: 2, pendingApproval: 1, awaitingOutcome: 1 } }) }

  it('aparece em Pedidos (trilho) com texto para leitor de tela e no título da aba', async () => {
    renderApp('/agenda', { staff: OWNER, routes: withPending })

    // O contador também aparece no atalho do dock; aqui, o do trilho. O link é buscado de novo a cada
    // tentativa: a casca da tela troca de lugar com a do esqueleto quando o pacote da tela chega.
    const railLink = () => within(screen.getByRole('navigation', { name: 'Principal' })).getByRole('link', { name: /Pedidos/ })
    await waitFor(() => expect(railLink().textContent).toContain('4'))
    expect(within(railLink()).getByText('4 pendências')).toBeTruthy()
    // Trilho e dock aparecem juntos: o contador só é lido uma vez (o do dock é mudo, mas continua visível).
    const dockLink = within(screen.getByRole('navigation', { name: 'Atalhos' })).getByRole('link', { name: /Pedidos/ })
    expect(dockLink.textContent).toContain('4')
    expect(within(dockLink).queryByText('4 pendências')).toBeNull()
    expect(screen.getAllByText('4 pendências')).toHaveLength(1)
    await waitFor(() => expect(document.title).toBe('(4) Agenda · Painel Brilhant Clinic'))
  })

  it('na recepção a soma não inclui o que espera a proprietária', async () => {
    renderApp('/agenda', { staff: RECEPTION, routes: withPending })

    const railLink = () => within(screen.getByRole('navigation', { name: 'Principal' })).getByRole('link', { name: /Pedidos/ })
    await waitFor(() => expect(within(railLink()).getByText('3 pendências')).toBeTruthy())
  })

  it('no celular, a pílula fica no atalho Pedidos da barra segmentada', async () => {
    renderApp('/agenda', { staff: OWNER, desktop: false, routes: withPending })

    const tab = () => within(screen.getByRole('navigation', { name: 'Atalhos' })).getByRole('link', { name: /Pedidos/ })
    await waitFor(() => expect(within(tab()).getByText('4 pendências')).toBeTruthy())
    expect(tab().closest('.dock--segmented')).toBeTruthy()
  })

  it('sem pendências, não há pílula nem número no título', async () => {
    renderApp('/agenda', { staff: OWNER })
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })

    expect(screen.queryByText(/pendência/)).toBeNull()
    // O título é um efeito da tela: pode chegar depois de a tela aparecer.
    await waitFor(() => expect(document.title).toBe('Agenda · Painel Brilhant Clinic'))
  })
})

describe('perfis', () => {
  it('a raiz abre a agenda, dentro da casca com o trilho e o dock (desktop)', async () => {
    const { router } = renderApp('/', { staff: OWNER })

    expect(await screen.findByRole('heading', { level: 1, name: 'Agenda' })).toBeTruthy()
    expect(router.state.location.pathname).toBe('/agenda')
    expect(screen.getByRole('navigation', { name: 'Principal' }).classList.contains('rail')).toBe(true)
    expect(screen.getByRole('navigation', { name: 'Atalhos' }).classList.contains('dock')).toBe(true)
    expect(topbar()).toBeTruthy()
    expect(screen.getByRole('main').id).toBe('conteudo')
    expect(screen.getByRole('link', { name: 'Pular para o conteúdo' }).getAttribute('href')).toBe('#conteudo')
  })

  it('a recepção não vê Financeiro, Equipe, Configurações e Auditoria na navegação', async () => {
    renderApp('/agenda', { staff: RECEPTION })
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })

    const nav = screen.getByRole('navigation', { name: 'Principal' })
    for (const hidden of ['Financeiro', 'Vendas', 'Equipe', 'Configurações', 'Auditoria']) {
      expect(within(nav).queryByRole('link', { name: hidden })).toBeNull()
    }
    expect(within(nav).getByRole('link', { name: 'Indicadores' })).toBeTruthy()
  })

  it.each(['/financeiro', '/vendas', '/equipe', '/configuracoes', '/auditoria'])(
    'a recepção que abre %s pelo endereço vê "Sem permissão" e nada é pedido à API',
    async (path) => {
      const { api } = renderApp(path, { staff: RECEPTION })

      expect(await screen.findByRole('heading', { level: 1, name: 'Você não tem acesso a esta página' })).toBeTruthy()
      expect(screen.getByText('Esta área é só da proprietária.')).toBeTruthy()
      expect(screen.getByRole('link', { name: 'Ir para a agenda' }).getAttribute('href')).toBe('/agenda')
      // Além da sessão e do contador do layout, nada é pedido: a tela proibida nem renderiza.
      const requested = api.fetchMock.mock.calls.map(([url]) => url).filter((url) => !url.endsWith('/pending-count'))
      expect(requested).toEqual(['/api/admin/auth/me'])
    },
  )

  it('a proprietária abre o Financeiro', async () => {
    renderApp('/financeiro', { staff: OWNER })

    expect(await screen.findByRole('heading', { level: 1, name: 'Financeiro' })).toBeTruthy()
    expect(await screen.findByText('Registro interno. Não é cobrança.')).toBeTruthy()
  })

  it('a proprietária abre Vendas e o item aparece no menu, antes do Financeiro', async () => {
    renderApp('/vendas', {
      staff: OWNER,
      routes: { 'GET /api/admin/finance/dashboard': () => json({ data: dashboardData() }) },
    })

    expect(await screen.findByRole('heading', { level: 1, name: 'Vendas' })).toBeTruthy()
    expect(await screen.findByRole('article', { name: 'Lucro' })).toBeTruthy()

    const links = within(screen.getByRole('navigation', { name: 'Principal' })).getAllByRole('link')
    const names = links.map((link) => link.textContent)
    expect(names.indexOf('Vendas')).toBeGreaterThan(-1)
    expect(names.indexOf('Vendas')).toBe(names.indexOf('Financeiro') - 1)
    expect(screen.getByRole('link', { name: 'Vendas' }).getAttribute('aria-current')).toBe('page')
  })

  it('no celular, a proprietária encontra Vendas na folha "Mais"', async () => {
    renderApp('/agenda', { staff: OWNER, desktop: false })
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })

    fireEvent.click(within(screen.getByRole('navigation', { name: 'Atalhos' })).getByRole('button', { name: 'Mais' }))

    const sheet = await screen.findByRole('dialog', { name: 'Mais' })
    expect(within(sheet).getByRole('link', { name: 'Vendas' }).getAttribute('href')).toBe('/vendas')
  })

  it.each([
    ['/equipe', 'Equipe'],
    ['/auditoria', 'Auditoria'],
    ['/configuracoes', 'Configurações'],
  ])('a proprietária abre %s', async (path, title) => {
    renderApp(path, { staff: OWNER })

    expect(await screen.findByRole('heading', { level: 1, name: title })).toBeTruthy()
  })


  it('endereço inexistente (já com sessão): "Página não encontrada"', async () => {
    renderApp('/nao-existe', { staff: OWNER })

    expect(await screen.findByRole('heading', { level: 1, name: 'Página não encontrada' })).toBeTruthy()
  })

  it('abre Minha conta', async () => {
    renderApp('/conta', { staff: RECEPTION })

    expect(await screen.findByRole('heading', { level: 1, name: 'Minha conta' })).toBeTruthy()
  })
})

describe('Anamneses', () => {
  const OWNER_WITH_ANAMNESIS = {
    [ME]: () => json({ data: { staff: OWNER, permissions: [...sessionFor(OWNER).permissions, 'anamnesis.view', 'anamnesis.fill', 'anamnesis.templates'] } }),
    'GET /api/admin/anamnesis/templates': () => json({ data: { templates: [] } }),
  }
  const RECEPTION_WITH_VIEW = {
    [ME]: () => json({ data: { staff: RECEPTION, permissions: [...sessionFor(RECEPTION).permissions, 'anamnesis.view'] } }),
  }

  it('o item "Anamneses" fica no trilho da proprietária, entre Equipe e Configurações', async () => {
    renderApp('/agenda', { staff: OWNER, routes: OWNER_WITH_ANAMNESIS })
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })

    const names = within(screen.getByRole('navigation', { name: 'Principal' })).getAllByRole('link').map((link) => link.textContent)

    expect(names.indexOf('Anamneses')).toBe(names.indexOf('Equipe') + 1)
    expect(names.indexOf('Configurações')).toBe(names.indexOf('Anamneses') + 1)
  })

  it('não entra no dock nem na barra de atalhos; abaixo do trilho está na folha "Mais"', async () => {
    renderApp('/agenda', { staff: OWNER, desktop: 'tablet', routes: OWNER_WITH_ANAMNESIS })
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })
    const dock = screen.getByRole('navigation', { name: 'Atalhos' })

    expect(within(dock).queryByRole('link', { name: 'Anamneses' })).toBeNull()
    fireEvent.click(within(dock).getByRole('button', { name: 'Mais' }))

    const sheet = await screen.findByRole('dialog', { name: 'Mais' })
    expect(within(sheet).getByRole('link', { name: 'Anamneses' }).getAttribute('href')).toBe('/anamneses')
  })

  it('a proprietária abre a lista de modelos', async () => {
    renderApp('/anamneses', { staff: OWNER, routes: OWNER_WITH_ANAMNESIS })

    expect(await screen.findByRole('heading', { level: 1, name: 'Anamneses' })).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Anamneses' }).getAttribute('aria-current')).toBe('page')
  })

  it('a recepção liberada para ver a anamnese não ganha item de menu nem abre a lista de modelos', async () => {
    renderApp('/anamneses', { staff: RECEPTION, routes: RECEPTION_WITH_VIEW })

    expect(await screen.findByRole('heading', { level: 1, name: 'Você não tem acesso a esta página' })).toBeTruthy()
    expect(within(screen.getByRole('navigation', { name: 'Principal' })).queryByRole('link', { name: 'Anamneses' })).toBeNull()
  })

  it('a folha de impressão abre FORA da casca do painel (sem trilho, dock nem barra de topo)', async () => {
    renderApp('/anamneses/modelos/t1/imprimir', {
      staff: RECEPTION,
      routes: {
        ...RECEPTION_WITH_VIEW,
        'GET /api/admin/anamnesis/templates/t1': () =>
          json({ data: { template: { id: 't1', title: 'Odontologia', builtin: true, active: true, provisional: true, version: 1, questions: [] } } }),
      },
    })

    expect(await screen.findByRole('heading', { level: 1, name: 'Anamnese: Odontologia' })).toBeTruthy()
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(screen.queryByRole('banner')).toBeNull()
    expect(screen.getByRole('button', { name: 'Imprimir' })).toBeTruthy()
  })

  it('a recepção sem "ver" que abre a impressão pelo endereço vê "Sem permissão" e nada da anamnese é pedido', async () => {
    const { api } = renderApp('/anamneses/ficha/r1/imprimir', { staff: RECEPTION })

    expect(await screen.findByRole('heading', { level: 1, name: 'Você não tem acesso a esta página' })).toBeTruthy()
    expect(api.fetchMock.mock.calls.map(([url]) => url).filter((url) => url.includes('/anamnesis/'))).toEqual([])
  })
})

describe('celular', () => {
  it('barra de topo com "Sair" à vista e a barra segmentada de atalhos, sem trilho nem dock', async () => {
    renderApp('/agenda', { staff: OWNER, desktop: false })
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })

    expect(topbar().querySelector('.button')).toBeTruthy()
    expect(within(topbar()).getByRole('button', { name: 'Sair' })).toBeTruthy()
    const tabs = screen.getByRole('navigation', { name: 'Atalhos' })
    expect(tabs.classList.contains('dock--segmented')).toBe(true)
    expect(within(tabs).getAllByRole('link').map((link) => link.textContent)).toEqual(['Agenda', 'Pedidos', 'Nova', 'Números'])
    expect(screen.queryByRole('navigation', { name: 'Principal' })).toBeNull()
    expect(within(topbar()).queryByRole('link', { name: 'Minha conta' })).toBeNull()
  })
})

describe('Pular para o conteúdo', () => {
  it('no desktop leva à área principal; no celular, ao título, depois da barra de atalhos', async () => {
    renderApp('/agenda', { staff: OWNER })
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })
    expect(screen.getByRole('link', { name: 'Pular para o conteúdo' }).getAttribute('href')).toBe('#conteudo')

    cleanup()
    renderApp('/agenda', { staff: OWNER, desktop: false })
    const title = await screen.findByRole('heading', { level: 1, name: 'Agenda' })

    const skip = screen.getByRole('link', { name: 'Pular para o conteúdo' })
    expect(skip.getAttribute('href')).toBe('#titulo')
    expect(document.getElementById('titulo')).toBe(title)
  })
})

describe('de 701 a 1050 px', () => {
  it('o dock traz os 4 atalhos e o "Mais", há o avatar de "Minha conta" e não há trilho nem barra segmentada', async () => {
    renderApp('/agenda', { staff: OWNER, desktop: 'tablet' })
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })

    const dock = screen.getByRole('navigation', { name: 'Atalhos' })
    expect(dock.classList.contains('dock')).toBe(true)
    expect(within(dock).getAllByRole('link').map((link) => link.textContent)).toEqual(['Agenda', 'Pedidos', 'Nova', 'Números'])
    expect(within(dock).getByRole('button', { name: 'Mais' })).toBeTruthy()
    expect(screen.queryByRole('navigation', { name: 'Principal' })).toBeNull()
    expect(document.querySelector('.dock--segmented')).toBeNull()
    expect(within(document.querySelector('.topbar')).getByRole('link', { name: 'Minha conta' }).getAttribute('href')).toBe('/conta')
  })

  it('"Mais" abre a folha com os destinos fora dos atalhos, e a recepção continua sem os de dinheiro', async () => {
    renderApp('/agenda', { staff: RECEPTION, desktop: 'tablet' })
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })

    fireEvent.click(within(screen.getByRole('navigation', { name: 'Atalhos' })).getByRole('button', { name: 'Mais' }))

    const sheet = await screen.findByRole('dialog', { name: 'Mais' })
    expect(within(sheet).getAllByRole('link').map((link) => link.textContent)).toEqual(['Bloqueios', 'Estoque', 'Minha conta'])
  })
})

describe('sair e sessão encerrada', () => {
  it('"Sair": o servidor confirma, as telas somem e a página vai para Entrar', async () => {
    renderApp('/agenda', { staff: OWNER, routes: { 'POST /api/admin/auth/logout': () => noContent() } })
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })
    let privateVisible = null
    vi.mocked(replaceLocation).mockImplementation(() => {
      privateVisible = screen.queryByRole('navigation') !== null
    })

    fireEvent.click(within(topbar()).getByRole('button', { name: 'Sair' }))

    await waitFor(() => expect(replaceLocation).toHaveBeenCalledWith('/entrar'))
    expect(privateVisible).toBe(false)
  })

  it('"Sair" sem conexão: avisa e a pessoa continua dentro', async () => {
    renderApp('/agenda', {
      staff: OWNER,
      routes: {
        'POST /api/admin/auth/logout': () => {
          throw new TypeError('Failed to fetch')
        },
      },
    })
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })

    fireEvent.click(screen.getByRole('button', { name: 'Sair' }))

    expect(await screen.findByText('Não foi possível sair agora. Verifique a conexão e tente de novo.')).toBeTruthy()
    expect(replaceLocation).not.toHaveBeenCalled()
    expect(screen.getByRole('heading', { level: 1, name: 'Agenda' })).toBeTruthy()
  })

  it('um 401 no meio do uso limpa a tela e leva a Entrar com o aviso de sessão encerrada', async () => {
    renderApp('/agenda', { staff: OWNER, routes: { 'GET /api/admin/appointments': () => apiError(401, 'UNAUTHENTICATED') } })
    await screen.findByRole('heading', { level: 1, name: 'Agenda' })
    let privateVisible = null
    vi.mocked(replaceLocation).mockImplementation(() => {
      privateVisible = screen.queryByRole('main') !== null
    })

    await expect(apiRequest('/api/admin/appointments')).rejects.toMatchObject({ code: 'UNAUTHENTICATED' })

    await waitFor(() => expect(replaceLocation).toHaveBeenCalledWith('/entrar?motivo=sessao'))
    expect(privateVisible).toBe(false)
  })
})

describe('sem conexão', () => {
  it('a casca mostra o aviso fixo de que confirmar, recusar e registrar ficam desativados, e a tela continua', async () => {
    const offline = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)

    try {
      renderApp('/agenda', { staff: OWNER })
      await screen.findByRole('heading', { level: 1, name: 'Agenda' })

      expect(
        screen.getAllByRole('status').some((region) =>
          region.textContent === 'Sem conexão. Confirmar, recusar e registrar ficam desativados até a conexão voltar.',
        ),
      ).toBe(true)
    } finally {
      offline.mockRestore()
    }
  })
})
