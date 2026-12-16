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
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays } from '../utils/clinicDate.js'
import { routeConfig } from './routeConfig.jsx'

configure({ asyncUtilTimeout: 5000 })

beforeAll(() => {
  window.scrollTo = vi.fn()
  window.matchMedia = vi.fn(() => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  // O jsdom não tem scrollIntoView: a revelação dos passos rola até o painel novo.
  Element.prototype.scrollIntoView = vi.fn()
  HTMLDialogElement.prototype.showModal = function showModal() {
    this.setAttribute('open', '')
  }
  HTMLDialogElement.prototype.close = function close() {
    this.removeAttribute('open')
    this.dispatchEvent(new Event('close'))
  }
})

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, vi.fn()], updateServiceWorker: vi.fn() }),
}))

const user = { id: 1, name: 'Maria Souza', email: 'maria@example.com', phone: '+5583988081231' }

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  })

const apiError = (status, code, message = 'Mensagem da API.') =>
  json({ error: { code, message } }, status)

const SERVICES = [
  {
    id: 's-facetas',
    slug: 'facetas',
    name: 'Facetas',
    category: 'DENTISTRY',
    durationMinutes: 60,
    priceCents: null,
  },
  {
    id: 's-botox',
    slug: 'botox',
    name: 'Botox',
    category: 'FACIAL_HARMONIZATION',
    durationMinutes: 60,
    priceCents: null,
  },
]
const PROFESSIONAL = { id: 'p1', name: 'Brunna Emanuelly' }

// "Hoje" nos testes: quarta-feira, 18/11/2026, 12:00 em Fortaleza. Só o Date é simulado;
// os temporizadores reais continuam, para o waitFor funcionar.
const TODAY = '2026-11-18'

// O dia 19 (quinta) não tem horário; o dia 23 aparece livre no calendário, mas já sem vaga ao abrir.
const UNAVAILABLE_DAY = '2026-11-19'

function slot(time, available = true) {
  const hour = Number(time.slice(0, 2)) + 3
  return {
    startsAt: `2026-11-20T${String(hour).padStart(2, '0')}:00:00.000Z`,
    endsAt: `2026-11-20T${String(hour + 1).padStart(2, '0')}:00:00.000Z`,
    time,
    professionalId: PROFESSIONAL.id,
    available,
  }
}

function appointment(overrides = {}) {
  return {
    id: 'a1',
    status: 'REQUESTED',
    startsAt: '2026-11-25T17:00:00.000Z',
    endsAt: '2026-11-25T18:00:00.000Z',
    service: { id: 's-botox', name: 'Botox' },
    professional: PROFESSIONAL,
    canCancel: true,
    cancelDeadline: '2026-11-24T17:00:00.000Z',
    ...overrides,
  }
}

function daysBetween(from, to) {
  const days = []
  for (let day = from; day <= to; day = addDays(day, 1)) {
    days.push({ date: day, available: day !== UNAVAILABLE_DAY })
  }
  return days
}

const daysHandler = ({ searchParams }) =>
  json({
    data: {
      timeZone: 'America/Fortaleza',
      days: daysBetween(searchParams.get('from'), searchParams.get('to')),
    },
  })

const slotsHandler = ({ searchParams }) =>
  json({
    data: {
      date: searchParams.get('date'),
      timeZone: 'America/Fortaleza',
      slots:
        searchParams.get('date') === '2026-11-20'
          ? [slot('09:00'), slot('10:00', false), slot('11:00')]
          : [],
    },
  })

const meOk = () => json({ data: { user } })
const meDenied = () => apiError(401, 'UNAUTHENTICATED', 'Faça login.')

// Responde por "MÉTODO /caminho" (sem a consulta); o handler recebe { searchParams, options }.
let fetchMock
function stubApi(routes) {
  const handlers = {
    'GET /api/auth/me': meOk,
    'GET /api/services': () => json({ data: { services: SERVICES } }),
    'GET /api/professionals': () => json({ data: { professionals: [PROFESSIONAL] } }),
    'GET /api/availability/days': daysHandler,
    'GET /api/availability': slotsHandler,
    'GET /api/appointments': () => json({ data: { appointments: [], nextCursor: null } }),
    ...routes,
  }
  fetchMock = vi.fn(async (path, options = {}) => {
    const url = new URL(path, 'http://localhost')
    const key = `${options.method ?? 'GET'} ${url.pathname}`
    if (!handlers[key]) {
      throw new Error(`Chamada inesperada: ${key}`)
    }
    return handlers[key]({ searchParams: url.searchParams, options })
  })
  vi.stubGlobal('fetch', fetchMock)
}

const callsTo = (method, pathname) =>
  fetchMock.mock.calls.filter(
    ([path, options]) => path.split('?')[0] === pathname && (options?.method ?? 'GET') === method,
  )

function renderApp(path) {
  const router = createMemoryRouter(routeConfig, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

const setOnline = (online) => vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(online)

const click = (element) => act(async () => fireEvent.click(element))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${TODAY}T15:00:00Z`))
  setOnline(true)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe('área do paciente: acesso e navegação', () => {
  it.each(['/agendar', '/minha-conta', '/minha-conta/historico', '/minha-conta/perfil', '/minha-conta/clinica'])(
    'sem sessão, %s leva ao login guardando o retorno',
    async (path) => {
      stubApi({ 'GET /api/auth/me': meDenied })

      const router = renderApp(path)

      expect(await screen.findByRole('heading', { level: 1, name: 'Entrar' })).toBeTruthy()
      expect(router.state.location.search).toBe(`?retorno=${encodeURIComponent(path)}`)
    },
  )

  it('marca só o item da página atual com aria-current e leva às outras páginas', async () => {
    stubApi({})
    renderApp('/minha-conta/historico')
    const nav = await screen.findByRole('navigation', { name: 'Área do paciente' })

    const current = within(nav)
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')
    expect(current.map((link) => link.textContent)).toEqual(['Histórico'])
    expect(within(nav).getAllByRole('link').map((link) => link.getAttribute('href'))).toEqual([
      '/agendar',
      '/minha-conta',
      '/minha-conta/historico',
      '/minha-conta/perfil',
      '/minha-conta/clinica',
    ])
  })

  it('A clínica mostra WhatsApp, endereço, rota e os horários em lista', async () => {
    stubApi({})
    renderApp('/minha-conta/clinica')

    expect(await screen.findByRole('heading', { level: 1, name: 'A clínica' })).toBeTruthy()
    expect(screen.getByText('Segunda a sexta')).toBeTruthy()
    expect(screen.getByText('09h às 12h e 14h às 19h')).toBeTruthy()
    expect(screen.getByText('09h às 13h')).toBeTruthy()
    expect(
      screen.getByRole('link', { name: /Como chegar na clínica/ }).getAttribute('href'),
    ).toMatch(/^https:\/\/www\.google\.com\/maps\/dir\//)
    expect(
      screen.getByRole('link', { name: /Conversar no WhatsApp/ }).getAttribute('href'),
    ).toMatch(/^https:\/\/wa\.me\/5583988081231/)
  })
})

describe('Agendar', () => {
  async function openScheduling() {
    renderApp('/agendar')
    await screen.findByRole('radio', { name: 'Botox' })
  }

  const dayButton = (name) => screen.getByRole('button', { name: new RegExp(name) })

  async function chooseDayServiceAndWait(day = '20 de novembro') {
    await waitFor(() => expect(dayButton(day).getAttribute('aria-disabled')).toBeNull())
    await click(dayButton(day))
    await click(screen.getByRole('radio', { name: 'Botox' }))
  }

  it('o texto de abertura diz que a clínica confirma o pedido, sem prometer confirmação pelo WhatsApp', async () => {
    stubApi({})
    await openScheduling()

    expect(
      screen.getByText(
        'Escolha o dia, o procedimento e o horário. A clínica confirma o seu pedido; acompanhe em Minha agenda.',
      ),
    ).toBeTruthy()
    expect(screen.queryByText(/confirm\w+ (pelo|por) WhatsApp|WhatsApp.*confirm/i)).toBeNull()
  })

  it('agrupa os procedimentos só por nome e mostra a profissional com o banner e a foto', async () => {
    stubApi({})
    await openScheduling()

    expect(screen.getByText('Odontologia')).toBeTruthy()
    expect(screen.getByText('Harmonização facial')).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Facetas' })).toBeTruthy()
    expect(screen.queryByText(/R\$|minutos/)).toBeNull()

    await chooseDayServiceAndWait()
    expect(await screen.findByText('Brunna Emanuelly')).toBeTruthy()
    expect(
      screen.getByRole('img', { name: 'Recepção da Brilhant Clinic, com o consultório ao fundo.' }),
    ).toBeTruthy()
    expect(document.querySelector('img.professional-card__photo').getAttribute('alt')).toBe('')
    expect(screen.queryByText(/provisório|provisória/i)).toBeNull()
  })

  it('ao escolher o procedimento mostra a duração média e, sem preço no banco, "a confirmar com a clínica"', async () => {
    stubApi({})
    await openScheduling()
    await waitFor(() => expect(dayButton('20 de novembro').getAttribute('aria-disabled')).toBeNull())
    await click(dayButton('20 de novembro'))

    await click(screen.getByRole('radio', { name: 'Botox' }))
    expect(screen.getByText('Duração média').nextElementSibling.textContent).toBe('1 hora')
    expect(screen.getByText('Valor').nextElementSibling.textContent).toBe('a confirmar com a clínica')
    expect(screen.queryByText(/R\$/)).toBeNull()
    expect(screen.queryByText(/fictício|provisório|demonstrativ/i)).toBeNull()
    expect(screen.getByText(/pagamento é feito direto com a clínica/)).toBeTruthy()

    // Trocar de procedimento troca o resumo.
    await click(screen.getByRole('radio', { name: 'Facetas' }))
    expect(screen.getByText('Valor').nextElementSibling.textContent).toBe('a confirmar com a clínica')
  })

  it('com preço cadastrado no banco, mostra o valor formatado', async () => {
    stubApi({
      'GET /api/services': () =>
        json({ data: { services: SERVICES.map((service) => ({ ...service, priceCents: 85000 })) } }),
    })
    await openScheduling()
    await waitFor(() => expect(dayButton('20 de novembro').getAttribute('aria-disabled')).toBeNull())
    await click(dayButton('20 de novembro'))

    await click(screen.getByRole('radio', { name: 'Botox' }))

    expect(
      screen.getByText('Valor').nextElementSibling.textContent.replace(/\s/g, ' '),
    ).toContain('R$ 850,00')
    expect(screen.queryByText(/fictício/i)).toBeNull()
  })

  it('dia sem horários fica aria-disabled e dito em texto, e não seleciona', async () => {
    stubApi({})
    await openScheduling()
    await waitFor(() => expect(dayButton('20 de novembro').getAttribute('aria-disabled')).toBeNull())

    const unavailable = dayButton('19 de novembro')
    expect(unavailable.getAttribute('aria-label')).toBe('quinta-feira, 19 de novembro, sem horários')
    expect(unavailable.getAttribute('aria-disabled')).toBe('true')
    await click(unavailable)
    expect(unavailable.getAttribute('aria-pressed')).toBe('false')
    // Dias já passados não são selecionáveis.
    expect(dayButton('17 de novembro').hasAttribute('disabled')).toBe(true)
  })

  it('no calendário, dia passado não é riscado, dia sem horário é, e hoje leva a marca de data', async () => {
    stubApi({})
    await openScheduling()
    await waitFor(() => expect(dayButton('20 de novembro').getAttribute('aria-disabled')).toBeNull())

    expect(dayButton('17 de novembro').getAttribute('data-unavailable')).toBeNull()
    expect(dayButton('19 de novembro').getAttribute('data-unavailable')).toBe('true')
    expect(dayButton('20 de novembro').getAttribute('data-unavailable')).toBeNull()
    expect(dayButton('18 de novembro').getAttribute('aria-current')).toBe('date')
  })

  it('enquanto os dias carregam, nenhum dia aparece como sem horário', async () => {
    let releaseDays
    stubApi({
      'GET /api/availability/days': (request) =>
        new Promise((resolve) => {
          releaseDays = () => resolve(daysHandler(request))
        }),
    })
    await openScheduling()

    const grid = screen.getByRole('table')
    expect(grid.getAttribute('aria-busy')).toBe('true')
    expect(grid.querySelectorAll('[data-unavailable]')).toHaveLength(0)
    expect(screen.getByText('Carregando os dias com horário')).toBeTruthy()

    // Nenhum dia da janela é clicável enquanto a lista não chega.
    const friday = dayButton('20 de novembro')
    expect(friday.getAttribute('aria-disabled')).toBe('true')
    expect(dayButton('18 de novembro').getAttribute('aria-disabled')).toBe('true')
    await click(friday)
    expect(friday.getAttribute('aria-pressed')).toBe('false')

    await act(async () => releaseDays())
    await waitFor(() => expect(grid.getAttribute('aria-busy')).toBe('false'))
  })

  it('enquanto o catálogo carrega, mostra o mesmo formulário com esqueletos e sem procedimentos', async () => {
    let releaseServices
    stubApi({
      'GET /api/services': () =>
        new Promise((resolve) => {
          releaseServices = () => resolve(json({ data: { services: SERVICES } }))
        }),
    })
    renderApp('/agendar')

    const form = await waitFor(() => {
      const element = document.querySelector('form.scheduling')
      expect(element).toBeTruthy()
      return element
    })
    expect(screen.getByText('Carregando os procedimentos')).toBeTruthy()
    expect(screen.queryByRole('radio')).toBeNull()
    expect(form.querySelectorAll('.step')).toHaveLength(3)
    expect(screen.getByRole('button', { name: 'Agendar' }).hasAttribute('disabled')).toBe(true)

    // Com a máquina ocupada, o pedido do catálogo pode ainda não ter saído quando o formulário
    // aparece: só libera a resposta depois que ele existir.
    await waitFor(() => expect(releaseServices).toBeTypeOf('function'))
    await act(async () => releaseServices())
    expect(await screen.findByRole('radio', { name: 'Botox' })).toBeTruthy()
    // Os mesmos painéis: o formulário não foi desmontado (a entrada da página não se repete).
    expect(document.querySelector('form.scheduling')).toBe(form)
  })

  it('trocar o dia depois de escolher o horário limpa o horário e desabilita Agendar', async () => {
    stubApi({})
    await openScheduling()
    await chooseDayServiceAndWait()
    await click(await screen.findByRole('button', { name: '09:00' }))
    const submit = screen.getByRole('button', { name: 'Agendar' })
    expect(submit.hasAttribute('disabled')).toBe(false)

    await click(dayButton('21 de novembro'))

    expect(submit.hasAttribute('disabled')).toBe(true)
    expect(document.querySelector('.scheduling__summary').textContent).toBe(
      'Falta escolher: horário.',
    )
  })

  it('trocar o procedimento depois de escolher o horário limpa o horário e desabilita Agendar', async () => {
    stubApi({})
    await openScheduling()
    await chooseDayServiceAndWait()
    await click(await screen.findByRole('button', { name: '09:00' }))
    const submit = screen.getByRole('button', { name: 'Agendar' })
    expect(submit.hasAttribute('disabled')).toBe(false)

    await click(screen.getByRole('radio', { name: 'Facetas' }))

    expect(submit.hasAttribute('disabled')).toBe(true)
    expect(document.querySelector('.scheduling__summary').textContent).toBe(
      'Falta escolher: horário.',
    )
  })

  it('com a lista de dias ainda sem chegar, não diz que não há outros dias com horário', async () => {
    let stallDays = false
    stubApi({
      'GET /api/availability/days': (request) =>
        stallDays ? new Promise(() => {}) : daysHandler(request),
    })
    await openScheduling()
    await chooseDayServiceAndWait('23 de novembro')
    expect(await screen.findByText('Dias com horário livre mais próximos:')).toBeTruthy()

    // Trocar o procedimento refaz a consulta dos dias; o dia 23 continua sem vaga.
    stallDays = true
    await click(screen.getByRole('radio', { name: 'Facetas' }))

    expect(await screen.findByText('Não há horários livres neste dia.')).toBeTruthy()
    expect(screen.queryByText(/Não há outros dias com horário livre/)).toBeNull()
    expect(screen.queryByText('Dias com horário livre mais próximos:')).toBeNull()
  })

  it('ao escolher um dia sugerido, o foco vai para esse dia no calendário, sem rolar a página', async () => {
    stubApi({})
    await openScheduling()
    await chooseDayServiceAndWait('23 de novembro')
    const chip = await screen.findByRole('button', { name: 'Terça-feira, 24 de novembro' })
    const focusSpy = vi.spyOn(HTMLElement.prototype, 'focus')

    await click(chip)

    const chosen = dayButton('24 de novembro')
    expect(chosen.getAttribute('aria-pressed')).toBe('true')
    expect(document.activeElement).toBe(chosen)
    // No celular o calendário fica acima: focar sem preventScroll levaria a página de volta ao topo.
    const chosenIndex = focusSpy.mock.contexts.lastIndexOf(chosen)
    expect(focusSpy.mock.calls[chosenIndex][0]).toEqual({ preventScroll: true })
  })

  it('os passos se revelam a cada escolha: só o 1 destravado, depois o 2, depois o 3', async () => {
    stubApi({})
    await openScheduling()
    const open = () =>
      [...document.querySelectorAll('.step')].map((step) => !step.hasAttribute('inert'))

    expect(open()).toEqual([true, false, false])
    expect(document.querySelector('.step:nth-of-type(1)').hasAttribute('data-locked')).toBe(false)
    expect(document.querySelectorAll('.step[data-locked="true"]')).toHaveLength(2)

    await waitFor(() => expect(dayButton('20 de novembro').getAttribute('aria-disabled')).toBeNull())
    await click(dayButton('20 de novembro'))
    expect(open()).toEqual([true, true, false])

    await click(screen.getByRole('radio', { name: 'Botox' }))
    expect(open()).toEqual([true, true, true])
    expect(document.querySelectorAll('.step[data-locked="true"]')).toHaveLength(0)
  })

  it('trocar o dia ou o procedimento depois não trava passo nenhum', async () => {
    stubApi({})
    await openScheduling()
    await chooseDayServiceAndWait()

    await click(dayButton('21 de novembro'))
    await click(screen.getByRole('radio', { name: 'Facetas' }))

    expect(document.querySelectorAll('.step[inert]')).toHaveLength(0)
  })

  it('com o catálogo atrasado, o dia abre o passo 2 (com esqueleto); a chegada da lista não move foco nem rolagem', async () => {
    let releaseServices
    stubApi({
      'GET /api/services': () =>
        new Promise((resolve) => {
          releaseServices = () => resolve(json({ data: { services: SERVICES } }))
        }),
    })
    renderApp('/agendar')
    await waitFor(() => expect(dayButton('20 de novembro').getAttribute('aria-disabled')).toBeNull())

    await click(dayButton('20 de novembro'))

    // O passo 2 abre por causa do dia, mostrando o esqueleto; o 3 espera o procedimento.
    expect([...document.querySelectorAll('.step')].map((step) => step.hasAttribute('inert'))).toEqual([
      false,
      false,
      true,
    ])
    expect(screen.getByText('Carregando os procedimentos')).toBeTruthy()
    const focused = document.activeElement
    Element.prototype.scrollIntoView.mockClear()

    await waitFor(() => expect(releaseServices).toBeTypeOf('function'))
    await act(async () => releaseServices())
    await screen.findByRole('radio', { name: 'Botox' })

    expect(document.activeElement).toBe(focused)
    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
  })

  it('escolher o dia com Enter leva o foco ao título do passo 2 e rola até ele', async () => {
    stubApi({})
    await openScheduling()
    await waitFor(() => expect(dayButton('20 de novembro').getAttribute('aria-disabled')).toBeNull())
    const friday = dayButton('20 de novembro')
    friday.focus()
    Element.prototype.scrollIntoView.mockClear()

    fireEvent.keyDown(friday, { key: 'Enter' })
    await click(friday)

    const title = screen.getByRole('heading', { level: 2, name: /^Procedimento/ })
    expect(document.activeElement).toBe(title)
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({ block: 'start', behavior: 'smooth' })
  })

  it('escolher o procedimento com seta mantém o foco no rádio', async () => {
    stubApi({})
    await openScheduling()
    await waitFor(() => expect(dayButton('20 de novembro').getAttribute('aria-disabled')).toBeNull())
    await click(dayButton('20 de novembro'))
    const radio = screen.getByRole('radio', { name: 'Botox' })
    radio.focus()

    fireEvent.keyDown(radio, { key: 'ArrowDown' })
    await click(radio)

    expect(radio.checked).toBe(true)
    expect(document.activeElement).toBe(radio)
  })

  it('depois de setas num rádio, um clique ou toque em outro controle volta a mover o foco ao passo revelado', async () => {
    stubApi({})
    await openScheduling()
    await waitFor(() => expect(dayButton('20 de novembro').getAttribute('aria-disabled')).toBeNull())
    await click(dayButton('20 de novembro'))
    const botox = screen.getByRole('radio', { name: 'Botox' })
    botox.focus()
    fireEvent.keyDown(botox, { key: 'ArrowUp' })

    // A seta foi a última interação; um toque no outro rádio a substitui.
    const facetas = screen.getByRole('radio', { name: 'Facetas' })
    fireEvent.pointerDown(facetas)
    await click(facetas)

    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 2, name: /^Horário/ }))
  })

  it('trocar o dia depois de os passos abertos não rola nem move o foco', async () => {
    stubApi({})
    await openScheduling()
    await chooseDayServiceAndWait()
    Element.prototype.scrollIntoView.mockClear()
    const friday = dayButton('21 de novembro')
    friday.focus()

    await click(friday)

    expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()
    expect(document.activeElement).toBe(friday)
  })

  it('o título do mês do calendário mantém o nome acessível "Mês de ano" (nível 3)', async () => {
    stubApi({})
    await openScheduling()

    expect(screen.getByRole('heading', { level: 3, name: 'Novembro de 2026' })).toBeTruthy()
  })

  it('os passos avançam com as escolhas: atual, concluído e botão só no fim', async () => {
    stubApi({})
    await openScheduling()
    const states = () =>
      [...document.querySelectorAll('.step')].map((step) => step.getAttribute('data-step-state'))
    const submit = screen.getByRole('button', { name: 'Agendar' })

    expect(states()).toEqual(['current', 'todo', 'todo'])

    await waitFor(() => expect(dayButton('20 de novembro').getAttribute('aria-disabled')).toBeNull())
    await click(dayButton('20 de novembro'))
    expect(states()).toEqual(['done', 'current', 'todo'])

    await click(screen.getByRole('radio', { name: 'Botox' }))
    expect(states()).toEqual(['done', 'done', 'current'])
    expect(submit.hasAttribute('disabled')).toBe(true)

    await click(await screen.findByRole('button', { name: '09:00' }))
    expect(states()).toEqual(['done', 'done', 'done'])
    expect(submit.hasAttribute('disabled')).toBe(false)
  })

  it('o resumo ao lado do botão diz o que falta e, com tudo escolhido, mostra dia, hora e procedimento', async () => {
    stubApi({})
    await openScheduling()
    const summary = () => document.querySelector('.scheduling__summary').textContent

    expect(summary()).toBe('Falta escolher: dia, procedimento e horário.')

    await waitFor(() => expect(dayButton('20 de novembro').getAttribute('aria-disabled')).toBeNull())
    await click(dayButton('20 de novembro'))
    expect(summary()).toBe('Falta escolher: procedimento e horário.')

    await click(screen.getByRole('radio', { name: 'Botox' }))
    expect(summary()).toBe('Falta escolher: horário.')

    await click(await screen.findByRole('button', { name: '09:00' }))
    expect(summary()).toContain('sex., 20 de nov. · 09:00')
    expect(summary()).toContain('Botox')
  })

  it('o valor e a duração ficam no passo 3, depois dos horários', async () => {
    stubApi({})
    await openScheduling()
    await chooseDayServiceAndWait()
    await screen.findByRole('button', { name: '09:00' })

    const timeStep = document.querySelector('.scheduling__time')
    expect(within(timeStep).getByText('Duração média')).toBeTruthy()
    expect(document.querySelector('.scheduling__service').textContent).not.toContain('Duração média')
  })

  it('agenda: horário escolhido em verde com aria-pressed, ocupado desabilitado com texto, pedido enviado', async () => {
    stubApi({ 'POST /api/appointments': ({ options }) => json({ data: { appointment: appointment({ id: 'novo', startsAt: JSON.parse(options.body).startsAt, endsAt: '2026-11-20T13:00:00.000Z' }) } }, 201) })
    await openScheduling()
    const submit = screen.getByRole('button', { name: 'Agendar' })
    expect(submit.hasAttribute('disabled')).toBe(true)

    await chooseDayServiceAndWait()
    const free = await screen.findByRole('button', { name: '09:00' })
    const busy = screen.getByRole('button', { name: '10:00 ocupado' })
    expect(busy.hasAttribute('disabled')).toBe(true)
    expect(submit.hasAttribute('disabled')).toBe(true)

    await click(free)
    expect(free.getAttribute('aria-pressed')).toBe('true')
    expect(free.getAttribute('data-state')).toBe('selected')
    expect(submit.hasAttribute('disabled')).toBe(false)

    await click(submit)

    const heading = await screen.findByRole('heading', { name: 'Pedido enviado' })
    expect(document.activeElement).toBe(heading)
    expect(screen.getByText('Solicitado: aguardando confirmação da clínica.')).toBeTruthy()
    expect(screen.getByText('A clínica vai confirmar pelo WhatsApp.')).toBeTruthy()
    expect(screen.getByText('Botox')).toBeTruthy()
    expect(screen.getByText('Sexta-feira, 20 de novembro')).toBeTruthy()
    expect(screen.getByText('09:00')).toBeTruthy()
    expect(screen.queryByText(/confirmado|pagamento/i)).toBeNull()
    expect(screen.getByRole('link', { name: 'Ver minha agenda' }).getAttribute('href')).toBe(
      '/minha-conta',
    )
    const [, options] = callsTo('POST', '/api/appointments')[0]
    expect(JSON.parse(options.body)).toEqual({
      serviceId: 's-botox',
      professionalId: 'p1',
      startsAt: '2026-11-20T12:00:00.000Z',
    })
  })

  it('dia sem vaga: diz que não há horários e sugere os próximos dias com horário', async () => {
    stubApi({})
    await openScheduling()

    await chooseDayServiceAndWait('23 de novembro')

    expect(await screen.findByText('Não há horários livres neste dia.')).toBeTruthy()
    expect(screen.getByText('Dias com horário livre mais próximos:')).toBeTruthy()
    const suggestion = screen.getByRole('button', { name: 'Terça-feira, 24 de novembro' })
    expect(screen.getByRole('button', { name: 'Quarta-feira, 25 de novembro' })).toBeTruthy()

    await click(suggestion)

    expect(dayButton('24 de novembro').getAttribute('aria-pressed')).toBe('true')
  })

  it('sem conexão: avisa, não deixa agendar e não envia nada', async () => {
    stubApi({})
    await openScheduling()
    await chooseDayServiceAndWait()
    await click(await screen.findByRole('button', { name: '09:00' }))
    expect(screen.getByRole('button', { name: 'Agendar' }).hasAttribute('disabled')).toBe(false)

    setOnline(false)
    await act(async () => window.dispatchEvent(new Event('offline')))

    expect(screen.getByText(/Agendar exige conexão/)).toBeTruthy()
    const submit = screen.getByRole('button', { name: 'Agendar' })
    expect(submit.hasAttribute('disabled')).toBe(true)
    await click(submit)
    expect(callsTo('POST', '/api/appointments')).toHaveLength(0)
  })

  it('409 SLOT_UNAVAILABLE: avisa, tira a escolha e recarrega os horários', async () => {
    let loads = 0
    stubApi({
      'GET /api/availability': ({ searchParams }) => {
        loads += 1
        return json({
          data: {
            date: searchParams.get('date'),
            timeZone: 'America/Fortaleza',
            slots: [slot('09:00', loads === 1), slot('11:00')],
          },
        })
      },
      'POST /api/appointments': () => apiError(409, 'SLOT_UNAVAILABLE'),
    })
    await openScheduling()
    await chooseDayServiceAndWait()
    await click(await screen.findByRole('button', { name: '09:00' }))

    await click(screen.getByRole('button', { name: 'Agendar' }))

    expect((await screen.findByRole('alert')).textContent).toMatch(/acabou de ser reservado/)
    expect(await screen.findByRole('button', { name: '09:00 ocupado' })).toBeTruthy()
    expect(callsTo('GET', '/api/availability').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByRole('button', { name: 'Agendar' }).hasAttribute('disabled')).toBe(true)
  })

  it('409 APPOINTMENT_LIMIT: explica o limite e aponta para Minha agenda', async () => {
    stubApi({ 'POST /api/appointments': () => apiError(409, 'APPOINTMENT_LIMIT') })
    await openScheduling()
    await chooseDayServiceAndWait()
    await click(await screen.findByRole('button', { name: '09:00' }))

    await click(screen.getByRole('button', { name: 'Agendar' }))

    expect((await screen.findByRole('alert')).textContent).toMatch(/limite de agendamentos/)
    expect(screen.getByRole('heading', { level: 1, name: 'Agendar consulta' })).toBeTruthy()
  })

  it('o calendário se move pelo teclado: setas, Home e PageDown (muda de mês)', async () => {
    stubApi({})
    await openScheduling()
    await waitFor(() => expect(dayButton('20 de novembro').getAttribute('aria-disabled')).toBeNull())

    const friday = dayButton('20 de novembro')
    friday.focus()
    fireEvent.keyDown(friday, { key: 'ArrowRight' })
    expect(document.activeElement.getAttribute('aria-label')).toMatch(/^sábado, 21 de novembro/)

    fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' })
    expect(document.activeElement.getAttribute('aria-label')).toMatch(/^sábado, 28 de novembro/)

    fireEvent.keyDown(document.activeElement, { key: 'Home' })
    expect(document.activeElement.getAttribute('aria-label')).toMatch(/^domingo, 22 de novembro/)

    fireEvent.keyDown(document.activeElement, { key: 'PageDown' })
    expect(await screen.findByRole('heading', { level: 3, name: 'Dezembro de 2026' })).toBeTruthy()
    await waitFor(() =>
      expect(document.activeElement.getAttribute('aria-label')).toMatch(/22 de dezembro/),
    )
  })

  it('não deixa voltar antes de hoje nem avançar além da janela de agendamento', async () => {
    stubApi({})
    await openScheduling()

    expect(screen.getByRole('button', { name: 'Mês anterior' }).hasAttribute('disabled')).toBe(true)
    await click(screen.getByRole('button', { name: 'Próximo mês' }))
    await click(screen.getByRole('button', { name: 'Próximo mês' }))

    // 18/11 + 60 dias cai em janeiro de 2027: é o último mês.
    expect(screen.getByRole('heading', { level: 3, name: 'Janeiro de 2027' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Próximo mês' }).hasAttribute('disabled')).toBe(true)
  })

  it('falha ao carregar os procedimentos: avisa e deixa tentar de novo', async () => {
    stubApi({ 'GET /api/services': () => apiError(500, 'INTERNAL_ERROR') })
    renderApp('/agendar')

    expect((await screen.findByRole('alert')).textContent).toMatch(/Não foi possível carregar a agenda/)
    expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeTruthy()
  })
})

describe('Minha agenda', () => {
  it('mostra data, hora, procedimento, profissional e estado em texto', async () => {
    stubApi({
      'GET /api/appointments': () =>
        json({ data: { appointments: [appointment({ status: 'CONFIRMED' })], nextCursor: null } }),
    })
    renderApp('/minha-conta')

    expect(await screen.findByText('Quarta-feira, 25 de novembro')).toBeTruthy()
    expect(screen.getByText('14:00')).toBeTruthy()
    expect(screen.getByText('Botox')).toBeTruthy()
    expect(screen.getByText('Brunna Emanuelly')).toBeTruthy()
    expect(screen.getByText('Confirmado')).toBeTruthy()
    // O bloco de data é decorativo: o texto completo está no <time>.
    const block = document.querySelector('.appointment-card__date')
    expect(block.getAttribute('aria-hidden')).toBe('true')
    expect(block.textContent).toBe('qua25nov.')
  })

  it('vazio: mensagem e botão para agendar', async () => {
    stubApi({})
    renderApp('/minha-conta')

    expect(await screen.findByText('Você não tem consultas marcadas.')).toBeTruthy()
    expect(screen.getByRole('link', { name: 'Agendar consulta' }).getAttribute('href')).toBe('/agendar')
  })

  it('sem canCancel: orienta a falar pelo WhatsApp e não oferece cancelar', async () => {
    stubApi({
      'GET /api/appointments': () =>
        json({ data: { appointments: [appointment({ canCancel: false })], nextCursor: null } }),
    })
    renderApp('/minha-conta')

    expect(
      await screen.findByText('Para cancelar com menos de 24 h, fale com a clínica pelo WhatsApp.'),
    ).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Cancelar consulta' })).toBeNull()
    expect(screen.getByRole('link', { name: /Falar com a clínica/ }).getAttribute('href')).toMatch(
      /^https:\/\/wa\.me\/5583988081231\?text=/,
    )
  })

  it('cancelar: abre o diálogo, confirma, avisa e atualiza a lista', async () => {
    let cancelled = false
    stubApi({
      'GET /api/appointments': () =>
        json({ data: { appointments: cancelled ? [] : [appointment()], nextCursor: null } }),
      'POST /api/appointments/a1/cancel': () => {
        cancelled = true
        return json({ data: { appointment: appointment({ status: 'CANCELLED', canCancel: false }) } })
      },
    })
    renderApp('/minha-conta')
    await click(await screen.findByRole('button', { name: 'Cancelar consulta' }))

    const dialog = screen.getByRole('dialog', { name: 'Cancelar esta consulta?' })
    expect(dialog.getAttribute('aria-describedby')).toBeTruthy()
    expect(within(dialog).getByRole('button', { name: 'Manter consulta' })).toBeTruthy()

    await click(within(dialog).getByRole('button', { name: 'Cancelar consulta' }))

    expect(await screen.findByText('Consulta cancelada.')).toBeTruthy()
    expect(await screen.findByText('Você não tem consultas marcadas.')).toBeTruthy()
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(callsTo('POST', '/api/appointments/a1/cancel')).toHaveLength(1)
  })

  it('manter a consulta fecha o diálogo sem cancelar', async () => {
    stubApi({ 'GET /api/appointments': () => json({ data: { appointments: [appointment()], nextCursor: null } }) })
    renderApp('/minha-conta')
    await click(await screen.findByRole('button', { name: 'Cancelar consulta' }))

    await click(screen.getByRole('button', { name: 'Manter consulta' }))

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fetchMock.mock.calls.some(([, options]) => options?.method === 'POST')).toBe(false)
  })

  it('409 CANCEL_WINDOW_CLOSED: fecha o diálogo e orienta a falar com a clínica', async () => {
    stubApi({
      'GET /api/appointments': () => json({ data: { appointments: [appointment()], nextCursor: null } }),
      'POST /api/appointments/a1/cancel': () => apiError(409, 'CANCEL_WINDOW_CLOSED'),
    })
    renderApp('/minha-conta')
    await click(await screen.findByRole('button', { name: 'Cancelar consulta' }))

    await click(
      within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancelar consulta' }),
    )

    expect((await screen.findByRole('alert')).textContent).toMatch(/prazo de 24 horas/)
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('sem conexão, o diálogo avisa e não deixa confirmar', async () => {
    stubApi({ 'GET /api/appointments': () => json({ data: { appointments: [appointment()], nextCursor: null } }) })
    renderApp('/minha-conta')
    await click(await screen.findByRole('button', { name: 'Cancelar consulta' }))

    setOnline(false)
    await act(async () => window.dispatchEvent(new Event('offline')))

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByRole('button', { name: 'Cancelar consulta' }).hasAttribute('disabled')).toBe(true)
    expect(within(dialog).getByText(/Sem internet não é possível/)).toBeTruthy()
  })
})

describe('Histórico', () => {
  it('lista com estado em texto e carrega mais com o cursor', async () => {
    stubApi({
      'GET /api/appointments': ({ searchParams }) =>
        searchParams.get('cursor') === 'c1'
          ? json({
              data: {
                appointments: [appointment({ id: 'a3', status: 'COMPLETED', canCancel: false })],
                nextCursor: null,
              },
            })
          : json({
              data: {
                appointments: [appointment({ id: 'a2', status: 'CANCELLED', canCancel: false })],
                nextCursor: 'c1',
              },
            }),
    })
    renderApp('/minha-conta/historico')

    expect(await screen.findByText('Cancelado')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Cancelar consulta' })).toBeNull()

    await click(screen.getByRole('button', { name: 'Carregar mais' }))

    expect(await screen.findByText('Realizado')).toBeTruthy()
    expect(screen.getByText('Cancelado')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).toBeNull()
    expect(callsTo('GET', '/api/appointments')[0][0]).toBe('/api/appointments?scope=history')
    expect(callsTo('GET', '/api/appointments')[1][0]).toBe('/api/appointments?scope=history&cursor=c1')
  })

  it('"Não compareceu" e "Não confirmado pela clínica" aparecem em texto, com ícone, e sem botão de cancelar', async () => {
    stubApi({
      'GET /api/appointments': () =>
        json({
          data: {
            appointments: [
              appointment({ id: 'a4', status: 'NO_SHOW', canCancel: false }),
              appointment({ id: 'a5', status: 'DECLINED', canCancel: false }),
            ],
            nextCursor: null,
          },
        }),
    })
    renderApp('/minha-conta/historico')

    expect(await screen.findByText('Não compareceu')).toBeTruthy()
    expect(screen.getByText('Não confirmado pela clínica')).toBeTruthy()
    expect(document.querySelectorAll('.appointment-card__status svg.lucide-user-x')).toHaveLength(1)
    expect(document.querySelectorAll('.appointment-card__status svg.lucide-circle-slash')).toHaveLength(1)
    expect(screen.getAllByText('Fale com a clínica pelo WhatsApp para escolher outro horário.')).toHaveLength(1)
    expect(screen.queryByRole('button', { name: 'Cancelar consulta' })).toBeNull()
  })

  it('vazio: informa que não há consultas no histórico', async () => {
    stubApi({})
    renderApp('/minha-conta/historico')

    expect(await screen.findByText('Você ainda não tem consultas no histórico.')).toBeTruthy()
  })
})

describe('Perfil', () => {
  const change = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } })

  it('salva só o que mudou e o usuário da sessão passa a mostrar os dados novos', async () => {
    stubApi({
      'PATCH /api/auth/me': () => json({ data: { user: { ...user, name: 'Maria Silva' } } }),
    })
    const router = renderApp('/minha-conta/perfil')
    await screen.findByLabelText('Nome completo')
    const save = screen.getByRole('button', { name: 'Salvar alterações' })
    expect(save.hasAttribute('disabled')).toBe(true)

    change('Nome completo', 'Maria Silva')
    await waitFor(() => expect(save.hasAttribute('disabled')).toBe(false))
    await click(save)

    expect(await screen.findByText('Dados atualizados.')).toBeTruthy()
    const [, options] = callsTo('PATCH', '/api/auth/me')[0]
    expect(JSON.parse(options.body)).toEqual({ name: 'Maria Silva' })

    // Ao sair e voltar, o formulário nasce do usuário da sessão, já atualizado.
    await act(() => router.navigate('/minha-conta/clinica'))
    await screen.findByRole('heading', { level: 1, name: 'A clínica' })
    await act(() => router.navigate('/minha-conta/perfil'))
    expect((await screen.findByLabelText('Nome completo')).value).toBe('Maria Silva')
  })

  it('o telefone ganha a máscara enquanto se digita só os números, e vai formatado à API', async () => {
    stubApi({
      'PATCH /api/auth/me': () => json({ data: { user: { ...user, phone: '+558333221234' } } }),
    })
    renderApp('/minha-conta/perfil')
    await screen.findByLabelText('Nome completo')
    const phone = screen.getByLabelText('Telefone (WhatsApp)')
    expect(document.getElementById(phone.getAttribute('aria-describedby')).textContent).toBe(
      'Digite só os números, com DDD.',
    )

    change('Telefone (WhatsApp)', '8333221234')
    expect(phone.value).toBe('(83) 3322-1234')
    await click(screen.getByRole('button', { name: 'Salvar alterações' }))

    expect(await screen.findByText('Dados atualizados.')).toBeTruthy()
    const [, options] = callsTo('PATCH', '/api/auth/me')[0]
    expect(JSON.parse(options.body)).toEqual({ phone: '(83) 3322-1234' })
  })

  it('digitar de novo o mesmo número do perfil não conta como mudança', async () => {
    stubApi({})
    renderApp('/minha-conta/perfil')
    await screen.findByLabelText('Nome completo')

    change('Telefone (WhatsApp)', '83988081231')

    expect(screen.getByLabelText('Telefone (WhatsApp)').value).toBe('(83) 98808-1231')
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Salvar alterações' }).hasAttribute('disabled')).toBe(true),
    )
  })

  it('com só espaços a mais, nada muda: não envia e o formulário volta ao salvo', async () => {
    stubApi({})
    renderApp('/minha-conta/perfil')
    const name = await screen.findByLabelText('Nome completo')
    const save = screen.getByRole('button', { name: 'Salvar alterações' })

    change('Nome completo', `${name.value} `)
    await waitFor(() => expect(save.hasAttribute('disabled')).toBe(false))
    await click(save)

    await waitFor(() => expect(save.hasAttribute('disabled')).toBe(true))
    expect(callsTo('PATCH', '/api/auth/me')).toHaveLength(0)
  })

  it('valida no cliente e não envia', async () => {
    stubApi({})
    renderApp('/minha-conta/perfil')
    await screen.findByLabelText('Nome completo')

    change('Nome completo', '  ')
    change('Telefone (WhatsApp)', '123')
    await click(screen.getByRole('button', { name: 'Salvar alterações' }))

    await waitFor(() =>
      expect(screen.getByLabelText('Nome completo').getAttribute('aria-invalid')).toBe('true'),
    )
    expect(screen.getByLabelText('Telefone (WhatsApp)').getAttribute('aria-invalid')).toBe('true')
    expect(callsTo('PATCH', '/api/auth/me')).toHaveLength(0)
  })

  it('mostra no campo o erro 422 do servidor', async () => {
    stubApi({
      'PATCH /api/auth/me': () =>
        json(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Dados inválidos.',
              details: [{ field: 'phone', message: 'Telefone inválido.' }],
            },
          },
          422,
        ),
    })
    renderApp('/minha-conta/perfil')
    await screen.findByLabelText('Nome completo')

    change('Telefone (WhatsApp)', '(83) 3322-1234')
    await click(screen.getByRole('button', { name: 'Salvar alterações' }))

    const phone = await waitFor(() => {
      const field = screen.getByLabelText('Telefone (WhatsApp)')
      expect(field.getAttribute('aria-invalid')).toBe('true')
      return field
    })
    expect(document.getElementById(phone.getAttribute('aria-describedby').split(' ').at(-1)).textContent).toBe(
      'Telefone inválido.',
    )
  })
})
