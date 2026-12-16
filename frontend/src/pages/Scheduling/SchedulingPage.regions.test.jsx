// @vitest-environment jsdom
import { act, cleanup, configure, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { routeConfig } from '../../routes/routeConfig.jsx'
import { addDays } from '../../utils/clinicDate.js'

configure({ asyncUtilTimeout: 5000 })

beforeAll(() => {
  window.scrollTo = vi.fn()
  window.matchMedia = vi.fn(() => ({ addEventListener: vi.fn(), removeEventListener: vi.fn() }))
  Element.prototype.scrollIntoView = vi.fn()
})

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({ needRefresh: [false, vi.fn()], updateServiceWorker: vi.fn() }),
}))

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
const apiError = (status, code) => json({ error: { code, message: 'Mensagem da API.' } }, status)

// O Intl separa "R$" do número com um espaço sem quebra; os testes não dependem desse caractere.
const plain = (text) => text.replace(/\s/g, ' ')

const PROFESSIONAL = { id: 'p1', name: 'Brunna Emanuelly' }
const REGIONS = [
  { key: 'testa', label: 'Testa', priceCents: 60000 },
  { key: 'glabela', label: 'Entre as sobrancelhas', priceCents: 45000 },
  { key: 'boca', label: 'Boca e lábios', priceCents: null },
]
const service = (overrides) => ({
  id: 's-botox',
  slug: 'botox',
  name: 'Botox',
  category: 'FACIAL_HARMONIZATION',
  durationMinutes: 60,
  priceCents: null,
  faceRegions: REGIONS,
  ...overrides,
})
const FACETAS = service({ id: 's-facetas', slug: 'facetas', name: 'Facetas', category: 'DENTISTRY', faceRegions: [] })

const TODAY = '2026-11-18'
const slot = {
  startsAt: '2026-11-20T12:00:00.000Z',
  endsAt: '2026-11-20T13:00:00.000Z',
  time: '09:00',
  professionalId: PROFESSIONAL.id,
  available: true,
}
const stored = (extra = {}) => ({
  id: 'novo',
  status: 'REQUESTED',
  startsAt: slot.startsAt,
  endsAt: slot.endsAt,
  service: { id: 's-botox', name: 'Botox' },
  professional: PROFESSIONAL,
  canCancel: true,
  ...extra,
})

let fetchMock
function stubApi(routes) {
  const handlers = {
    'GET /api/auth/me': () => json({ data: { user: { id: 1, name: 'Maria', email: 'm@e.com', phone: '+5583988081231' } } }),
    'GET /api/services': () => json({ data: { services: [FACETAS, service()] } }),
    'GET /api/professionals': () => json({ data: { professionals: [PROFESSIONAL] } }),
    'GET /api/availability/days': ({ searchParams }) => {
      const days = []
      for (let day = searchParams.get('from'); day <= searchParams.get('to'); day = addDays(day, 1)) {
        days.push({ date: day, available: true })
      }
      return json({ data: { timeZone: 'America/Fortaleza', days } })
    },
    'GET /api/availability': ({ searchParams }) =>
      json({ data: { date: searchParams.get('date'), timeZone: 'America/Fortaleza', slots: [slot] } }),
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

const posts = () =>
  fetchMock.mock.calls
    .filter(([path, options]) => path === '/api/appointments' && options?.method === 'POST')
    .map(([, options]) => JSON.parse(options.body))

const click = (element) => act(async () => fireEvent.click(element))

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date(`${TODAY}T15:00:00Z`))
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

async function openAndChooseDay() {
  render(<RouterProvider router={createMemoryRouter(routeConfig, { initialEntries: ['/agendar'] })} />)
  await screen.findByRole('radio', { name: 'Botox' })
  const day = () => screen.getByRole('button', { name: /20 de novembro/ })
  await waitFor(() => expect(day().getAttribute('aria-disabled')).toBeNull())
  await click(day())
}

const region = (name) => screen.getByRole('checkbox', { name })
const agendar = () => screen.getByRole('button', { name: 'Agendar' })
const actionSummary = () => plain(document.querySelector('.scheduling__summary').textContent)

describe('Agendar: rosto com regiões', () => {
  it('procedimento sem regiões não ganha painel nem trava o horário', async () => {
    stubApi({})
    await openAndChooseDay()

    await click(screen.getByRole('radio', { name: 'Facetas' }))

    expect(screen.queryByRole('heading', { name: /^Região/ })).toBeNull()
    expect(document.querySelector('.scheduling').hasAttribute('data-regions')).toBe(false)
    expect(await screen.findByRole('button', { name: '09:00' })).toBeTruthy()
  })

  it('com regiões, o horário abre junto com o procedimento e só o botão espera a região', async () => {
    stubApi({})
    await openAndChooseDay()

    await click(screen.getByRole('radio', { name: 'Botox' }))

    expect(screen.getByRole('heading', { name: /^Região/ })).toBeTruthy()
    expect(await screen.findByRole('button', { name: '09:00' })).toBeTruthy()
    expect(actionSummary()).toBe('Falta escolher: região e horário.')
    expect(screen.getByText('Valor').nextElementSibling.textContent).toBe('Escolha as regiões')

    await click(screen.getByRole('button', { name: '09:00' }))

    expect(actionSummary()).toBe('Falta escolher: região.')
    expect(agendar().hasAttribute('disabled')).toBe(true)

    await click(region('Testa'))

    expect(agendar().hasAttribute('disabled')).toBe(false)
    // O valor do passo do horário é o total das regiões, não o preço do procedimento.
    expect(plain(screen.getByText('Valor').nextElementSibling.textContent)).toBe('R$ 600,00')
  })

  it('a ordem do DOM é dia, procedimento, horário, região e ação', async () => {
    stubApi({})
    await openAndChooseDay()
    await click(screen.getByRole('radio', { name: 'Botox' }))

    const order = [...document.querySelector('.scheduling').children].map((child) =>
      [...child.classList].find((name) => /^scheduling__(date|service|time|region|action)$/.test(name)),
    )

    expect(order).toEqual([
      'scheduling__date',
      'scheduling__service',
      'scheduling__time',
      'scheduling__region',
      'scheduling__action',
    ])
  })

  it('a faixa de região não rouba o foco do horário que acabou de abrir', async () => {
    stubApi({})
    await openAndChooseDay()

    await click(screen.getByRole('radio', { name: 'Botox' }))

    expect(document.activeElement).toBe(screen.getByRole('heading', { name: /^Horário/ }))
  })

  it('decidir na consulta também abre o horário e vai no pedido sem regiões nem total', async () => {
    stubApi({
      'POST /api/appointments': () =>
        json({ data: { appointment: stored({ faceRegions: [], faceRegionsDeferred: true }) } }, 201),
    })
    await openAndChooseDay()
    await click(screen.getByRole('radio', { name: 'Botox' }))

    await click(region('Prefiro decidir na consulta'))
    await click(await screen.findByRole('button', { name: '09:00' }))
    expect(screen.getByText('Valor').nextElementSibling.textContent).toBe('a definir na consulta')
    expect(actionSummary()).toContain('Botox · regiões na consulta')

    await click(agendar())

    expect(await screen.findByRole('heading', { name: 'Pedido enviado' })).toBeTruthy()
    expect(posts()).toEqual([
      {
        serviceId: 's-botox',
        professionalId: 'p1',
        startsAt: slot.startsAt,
        faceRegionsDeferred: true,
      },
    ])
    expect(screen.getByText('A definir na consulta')).toBeTruthy()
  })

  it('o pedido leva as chaves e o total mostrado (nunca o preço de cada região)', async () => {
    stubApi({
      'POST /api/appointments': () =>
        json(
          {
            data: {
              appointment: stored({
                faceRegions: [
                  { key: 'testa', label: 'Testa' },
                  { key: 'boca', label: 'Boca e lábios' },
                ],
                faceRegionsDeferred: false,
              }),
            },
          },
          201,
        ),
    })
    await openAndChooseDay()
    await click(screen.getByRole('radio', { name: 'Botox' }))
    await click(region('Boca e lábios'))
    await click(region('Testa'))
    await click(await screen.findByRole('button', { name: '09:00' }))

    expect(actionSummary()).toContain('Botox · Testa e Boca e lábios')
    await click(agendar())

    expect(await screen.findByRole('heading', { name: 'Pedido enviado' })).toBeTruthy()
    expect(posts()).toEqual([
      {
        serviceId: 's-botox',
        professionalId: 'p1',
        startsAt: slot.startsAt,
        faceRegions: ['testa', 'boca'],
        displayedTotalCents: 60000,
      },
    ])
    expect(screen.getByText('Boca e lábios')).toBeTruthy()
    expect(document.querySelector('.booking-success').textContent).not.toContain('R$')
  })

  it('regiões sem preço: o pedido leva o total como null, que o servidor exige', async () => {
    stubApi({
      'POST /api/appointments': () =>
        json({ data: { appointment: stored({ faceRegions: [{ key: 'boca', label: 'Boca e lábios' }] }) } }, 201),
    })
    await openAndChooseDay()
    await click(screen.getByRole('radio', { name: 'Botox' }))
    await click(region('Boca e lábios'))
    await click(await screen.findByRole('button', { name: '09:00' }))
    await click(agendar())

    expect(await screen.findByRole('heading', { name: 'Pedido enviado' })).toBeTruthy()
    expect(posts()[0]).toEqual({
      serviceId: 's-botox',
      professionalId: 'p1',
      startsAt: slot.startsAt,
      faceRegions: ['boca'],
      displayedTotalCents: null,
    })
  })

  it('o botão Agendar volta a esperar a região se todas forem desmarcadas, sem travar o horário', async () => {
    stubApi({})
    await openAndChooseDay()
    await click(screen.getByRole('radio', { name: 'Botox' }))
    await click(region('Testa'))
    await click(await screen.findByRole('button', { name: '09:00' }))
    expect(agendar().hasAttribute('disabled')).toBe(false)

    await click(region('Testa'))

    expect(screen.getByRole('button', { name: '09:00' })).toBeTruthy()
    expect(agendar().hasAttribute('disabled')).toBe(true)
    expect(actionSummary()).toBe('Falta escolher: região.')
  })

  it('trocar de procedimento limpa as regiões e o horário', async () => {
    stubApi({})
    await openAndChooseDay()
    await click(screen.getByRole('radio', { name: 'Botox' }))
    await click(region('Testa'))
    await click(await screen.findByRole('button', { name: '09:00' }))

    await click(screen.getByRole('radio', { name: 'Facetas' }))
    await click(screen.getByRole('radio', { name: 'Botox' }))

    expect(region('Testa').checked).toBe(false)
    expect(actionSummary()).toBe('Falta escolher: região e horário.')
  })

  it('sem conexão, o pedido não é enviado', async () => {
    stubApi({})
    await openAndChooseDay()
    await click(screen.getByRole('radio', { name: 'Botox' }))
    await click(region('Testa'))
    await click(await screen.findByRole('button', { name: '09:00' }))
    vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    await act(async () => window.dispatchEvent(new Event('offline')))

    expect(agendar().hasAttribute('disabled')).toBe(true)
    expect(posts()).toEqual([])
  })
})

describe('Agendar: 409 FACE_REGIONS_CHANGED (valores ou regiões mudaram)', () => {
  const changedPrice = service({
    faceRegions: [
      { key: 'testa', label: 'Testa', priceCents: 70000 },
      { key: 'glabela', label: 'Entre as sobrancelhas', priceCents: 45000 },
    ],
  })

  async function reachTheConflict(routes) {
    stubApi({
      'POST /api/appointments': () => apiError(409, 'FACE_REGIONS_CHANGED'),
      ...routes,
    })
    await openAndChooseDay()
    await click(screen.getByRole('radio', { name: 'Botox' }))
    await click(region('Testa'))
    await click(region('Boca e lábios'))
    await click(await screen.findByRole('button', { name: '09:00' }))
    await click(agendar())
    await screen.findByRole('alert')
  }

  it('recarrega os preços, avisa, mantém dia, horário e as regiões que ainda valem', async () => {
    let loads = 0
    await reachTheConflict({
      'GET /api/services': () => {
        loads += 1
        return json({ data: { services: [FACETAS, loads === 1 ? service() : changedPrice] } })
      },
    })

    expect(screen.getByRole('alert').textContent).toBe(
      'Os valores das regiões foram atualizados. Confira antes de agendar.',
    )
    expect(loads).toBe(2)
    // "Boca e lábios" saiu do procedimento; "Testa" fica com o preço novo.
    expect(screen.queryByRole('checkbox', { name: 'Boca e lábios' })).toBeNull()
    expect(region('Testa').checked).toBe(true)
    expect(plain(document.querySelector('.face-map__total').textContent)).toContain('R$ 700,00')
    // O dia e o horário continuam escolhidos, e o paciente confirma de novo.
    expect(screen.getByRole('button', { name: '09:00' }).getAttribute('aria-pressed')).toBe('true')
    expect(agendar().hasAttribute('disabled')).toBe(false)
  })

  it('o novo pedido leva o total atualizado', async () => {
    let loads = 0
    let attempts = 0
    await reachTheConflict({
      'GET /api/services': () => {
        loads += 1
        return json({ data: { services: [FACETAS, loads === 1 ? service() : changedPrice] } })
      },
      'POST /api/appointments': () => {
        attempts += 1
        return attempts === 1
          ? apiError(409, 'FACE_REGIONS_CHANGED')
          : json({ data: { appointment: stored({ faceRegions: [{ key: 'testa', label: 'Testa' }], faceRegionsDeferred: false }) } }, 201)
      },
    })

    await click(agendar())

    expect(await screen.findByRole('heading', { name: 'Pedido enviado' })).toBeTruthy()
    expect(posts().at(-1)).toMatchObject({ faceRegions: ['testa'], displayedTotalCents: 70000 })
  })

  it('se nenhuma região escolhida vale mais, pede a região de novo sem perder o horário', async () => {
    let loads = 0
    await reachTheConflict({
      'GET /api/services': () => {
        loads += 1
        const onlyGlabela = service({
          faceRegions: [{ key: 'glabela', label: 'Entre as sobrancelhas', priceCents: 45000 }],
        })
        return json({ data: { services: [FACETAS, loads === 1 ? service() : onlyGlabela] } })
      },
    })

    expect(region('Entre as sobrancelhas').checked).toBe(false)
    expect(actionSummary()).toBe('Falta escolher: região.')
    expect(agendar().hasAttribute('disabled')).toBe(true)

    await click(region('Entre as sobrancelhas'))

    expect(screen.getByRole('button', { name: '09:00' }).getAttribute('aria-pressed')).toBe('true')
    expect(agendar().hasAttribute('disabled')).toBe(false)
  })

  it('se não der para recarregar, diz isso e não envia nada além do pedido recusado', async () => {
    let loads = 0
    await reachTheConflict({
      'GET /api/services': () => {
        loads += 1
        return loads === 1 ? json({ data: { services: [FACETAS, service()] } }) : apiError(500, 'INTERNAL_ERROR')
      },
    })

    expect(screen.getByRole('alert').textContent).toBe(
      'Os valores das regiões mudaram e não foi possível atualizá-los agora. Tente novamente.',
    )
    expect(posts()).toHaveLength(1)
  })
})
