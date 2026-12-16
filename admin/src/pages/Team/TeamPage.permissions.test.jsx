// @vitest-environment jsdom
import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { NOW, renderRoute, stubDialog, unstubDialog } from '../../test/agenda.jsx'
import { apiError, json, OWNER, stubApi } from '../../test/api.js'
import { TeamPage } from './TeamPage.jsx'

const LIST = 'GET /api/admin/staff'
const LOAD = 'GET /api/admin/staff/s2/permissions'
const SAVE = 'PUT /api/admin/staff/s2/permissions'

beforeAll(stubDialog)
afterAll(unstubDialog)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(NOW)
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

const FIVE = ['blocks.manage', 'offsite.create', 'outcome.mark', 'requests.review', 'stock.manage']

const person = (overrides = {}) => ({
  id: 's2',
  name: 'Maria Souza',
  email: 'maria@clinica.test',
  role: 'RECEPTION',
  status: 'ACTIVE',
  firstAccessCompletedAt: '2026-11-20T15:00:00.000Z',
  lastLoginAt: '2026-11-24T12:30:00.000Z',
  failedLoginsSinceLastLogin: 0,
  codeLocked: false,
  permissions: FIVE,
  ...overrides,
})
const owner = () => person({ id: 's1', name: 'Brunna Emanuelly', email: 'brunna@clinica.test', role: 'OWNER', permissions: null })

function renderPage(routes = {}, auth = {}) {
  const api = stubApi({
    [LIST]: () => json({ data: { staff: [owner(), person()] } }),
    [LOAD]: () => json({ data: { staffId: 's2', permissions: FIVE } }),
    ...routes,
  })
  renderRoute(<TeamPage />, { staff: OWNER, path: '/equipe', auth })

  return api
}

const cardOf = (name) => screen.getByRole('heading', { level: 3, name }).closest('li')

async function openSheet() {
  await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })
  fireEvent.click(within(cardOf('Maria Souza')).getByRole('button', { name: 'Permissões: Maria Souza' }))
  const sheet = await screen.findByRole('dialog', { name: 'Permissões de Maria Souza' })
  await within(sheet).findByRole('switch', { name: 'Cuidar do estoque' })

  return sheet
}

const toggle = (sheet, name) => fireEvent.click(within(sheet).getByRole('switch', { name }))
const typeCode = (sheet, code = '123456') =>
  fireEvent.change(within(sheet).getByLabelText('Código do autenticador'), { target: { value: code } })
const save = (sheet) => fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar permissões' }))

describe('Equipe: botão e resumo de permissões', () => {
  it('a recepção tem "Permissões" (antes de redefinir e desativar) e "5 de 8 permissões ligadas."', async () => {
    renderPage()
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })
    const card = cardOf('Maria Souza')

    const names = within(card)
      .getAllByRole('button')
      .map((button) => button.getAttribute('aria-label'))

    expect(names).toEqual(['Permissões: Maria Souza', 'Redefinir acesso: Maria Souza', 'Desativar: Maria Souza'])
    expect(within(card).getByText('5 de 8 permissões ligadas.')).toBeTruthy()
  })

  it('a proprietária não tem o botão nem o resumo', async () => {
    renderPage()
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    expect(within(cardOf('Brunna Emanuelly')).queryByRole('button', { name: /Permissões/ })).toBeNull()
    expect(within(cardOf('Brunna Emanuelly')).queryByText(/permissões ligadas/)).toBeNull()
  })

  it('conta desativada também tem o botão', async () => {
    renderPage({ [LIST]: () => json({ data: { staff: [owner(), person({ status: 'DISABLED' })] } }) })
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    expect(within(cardOf('Maria Souza')).getByRole('button', { name: 'Permissões: Maria Souza' })).toBeTruthy()
  })

  it('sem conexão, o botão fica desabilitado como os outros da Equipe', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderPage()
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })

    expect(within(cardOf('Maria Souza')).getByRole('button', { name: 'Permissões: Maria Souza' }).disabled).toBe(true)
  })
})

describe('Folha de permissões: abre com o que a API devolve', () => {
  it('mostra os oito interruptores nos três grupos, ligados só os que a API diz', async () => {
    renderPage({ [LOAD]: () => json({ data: { staffId: 's2', permissions: ['stock.manage', 'anamnesis.view'] } }) })
    const sheet = await openSheet()

    expect(within(sheet).getAllByRole('switch')).toHaveLength(8)
    expect(within(sheet).getByRole('group', { name: 'Pedidos e consultas' })).toBeTruthy()
    expect(within(sheet).getByRole('group', { name: 'Agenda, estoque e números' })).toBeTruthy()
    expect(within(sheet).getByRole('group', { name: 'Anamnese (dado de saúde)' })).toBeTruthy()
    expect(within(sheet).getByRole('switch', { name: 'Cuidar do estoque' }).checked).toBe(true)
    expect(within(sheet).getByRole('switch', { name: 'Ver anamneses preenchidas' }).checked).toBe(true)
    // O padrão da recepção (as seis de hoje) NÃO é presumido: o que a API não trouxe está desligado.
    expect(within(sheet).getByRole('switch', { name: 'Confirmar e recusar pedidos do site' }).checked).toBe(false)
    expect(within(sheet).getByRole('switch', { name: 'Bloquear dias e horários' }).checked).toBe(false)
    expect(within(sheet).getByRole('switch', { name: 'Preencher anamnese' }).checked).toBe(false)
  })

  it('tem a introdução, "Sempre ligado" para a agenda e o bloco "Fica só com você"', async () => {
    renderPage()
    const sheet = await openSheet()

    expect(within(sheet).getByText(/Escolha o que Maria pode fazer no painel. Só você muda isto. Vale assim que você salvar./)).toBeTruthy()
    expect(within(sheet).getByText('Ver a agenda')).toBeTruthy()
    expect(within(sheet).getByText('Sempre ligado')).toBeTruthy()
    expect(within(sheet).getByRole('heading', { name: 'Fica só com você' })).toBeTruthy()
    expect(within(sheet).getByText(/Modelos de anamnese/)).toBeTruthy()
    expect(within(sheet).getByText('Anamnese é dado de saúde. Libere só para quem precisa.')).toBeTruthy()
  })

  it('conta desativada: a introdução avisa que as permissões valem quando ela for reativada', async () => {
    renderPage({ [LIST]: () => json({ data: { staff: [owner(), person({ status: 'DISABLED' })] } }) })
    const sheet = await openSheet()

    expect(within(sheet).getByText(/A conta está desativada. As permissões valem quando ela for reativada./)).toBeTruthy()
  })

  it('carregando, avisa por escrito; falhando, oferece tentar de novo', async () => {
    let attempts = 0
    renderPage({
      [LOAD]: () => {
        attempts += 1
        return attempts === 1 ? apiError(500, 'INTERNAL_ERROR') : json({ data: { staffId: 's2', permissions: FIVE } })
      },
    })
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })
    fireEvent.click(within(cardOf('Maria Souza')).getByRole('button', { name: 'Permissões: Maria Souza' }))
    const sheet = await screen.findByRole('dialog', { name: 'Permissões de Maria Souza' })

    expect(await within(sheet).findByText('Não foi possível carregar as permissões.')).toBeTruthy()

    fireEvent.click(within(sheet).getByRole('button', { name: 'Tentar novamente' }))

    expect(await within(sheet).findByRole('switch', { name: 'Cuidar do estoque' })).toBeTruthy()
  })

  it('conta que não existe mais (404 ao abrir): fecha e avisa que a lista foi atualizada', async () => {
    const api = renderPage({ [LOAD]: () => apiError(404, 'NOT_FOUND') })
    await screen.findByRole('heading', { level: 3, name: 'Maria Souza' })
    fireEvent.click(within(cardOf('Maria Souza')).getByRole('button', { name: 'Permissões: Maria Souza' }))

    expect(await screen.findByText('Esta conta não existe mais. A lista foi atualizada.')).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: 'Permissões de Maria Souza' })).toBeNull()
    await waitFor(() => expect(api.callsTo(LIST).length).toBeGreaterThan(1))
  })
})

describe('Folha de permissões: "Preencher anamnese" depende de "Ver anamneses"', () => {
  it('sem "Ver" ligado, "Preencher" fica desabilitado e a dica diz o motivo', async () => {
    renderPage()
    const sheet = await openSheet()
    const fill = within(sheet).getByRole('switch', { name: 'Preencher anamnese' })

    expect(fill.disabled).toBe(true)
    expect(within(sheet).getByText('Ligue "Ver anamneses preenchidas" primeiro.')).toBeTruthy()
    expect(fill.getAttribute('aria-describedby')).toBeTruthy()
  })

  it('ligar "Ver" libera "Preencher"', async () => {
    renderPage()
    const sheet = await openSheet()

    toggle(sheet, 'Ver anamneses preenchidas')

    expect(within(sheet).getByRole('switch', { name: 'Preencher anamnese' }).disabled).toBe(false)
  })

  it('desligar "Ver" desliga "Preencher" junto e anuncia', async () => {
    renderPage({
      [LOAD]: () => json({ data: { staffId: 's2', permissions: ['anamnesis.view', 'anamnesis.fill'] } }),
    })
    const sheet = await openSheet()
    expect(within(sheet).getByRole('switch', { name: 'Preencher anamnese' }).checked).toBe(true)

    toggle(sheet, 'Ver anamneses preenchidas')

    expect(within(sheet).getByRole('switch', { name: 'Preencher anamnese' }).checked).toBe(false)
    expect(within(sheet).getByRole('status').textContent).toBe('Preencher anamnese também foi desligado, porque depende de ver.')
  })
})

describe('Folha de permissões: salvar', () => {
  it('sem mudança: "Nada foi alterado." e nada é enviado', async () => {
    const api = renderPage()
    const sheet = await openSheet()

    save(sheet)

    expect(await within(sheet).findByText('Nada foi alterado.')).toBeTruthy()
    expect(api.callsTo(SAVE)).toHaveLength(0)
  })

  it('envia o conjunto inteiro, na ordem da lista, com o código; fecha, avisa e atualiza o resumo', async () => {
    const api = renderPage({
      [SAVE]: ({ body }) => json({ data: { staff: person({ permissions: body.permissions }) } }),
    })
    const sheet = await openSheet()

    toggle(sheet, 'Cuidar do estoque')
    toggle(sheet, 'Ver anamneses preenchidas')
    typeCode(sheet)
    save(sheet)

    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Permissões de Maria Souza' })).toBeNull())
    expect(JSON.parse(api.callsTo(SAVE)[0][1].body)).toEqual({
      permissions: ['requests.review', 'offsite.create', 'outcome.mark', 'blocks.manage', 'anamnesis.view'],
      reauthCode: '123456',
    })
    expect(screen.getByText('Permissões de Maria Souza atualizadas.')).toBeTruthy()
    expect(within(cardOf('Maria Souza')).getByText('5 de 8 permissões ligadas.')).toBeTruthy()
  })

  it('pede o código: sem ele, não envia', async () => {
    const api = renderPage()
    const sheet = await openSheet()

    toggle(sheet, 'Cuidar do estoque')
    save(sheet)

    expect(await within(sheet).findByText(/código/i, { selector: '.text-field__error span' })).toBeTruthy()
    expect(api.callsTo(SAVE)).toHaveLength(0)
  })

  it('código errado (401): o erro aparece no campo e a folha continua aberta', async () => {
    renderPage({ [SAVE]: () => apiError(401, 'REAUTH_FAILED') })
    const sheet = await openSheet()

    toggle(sheet, 'Cuidar do estoque')
    typeCode(sheet)
    save(sheet)

    expect(await within(sheet).findByText('Código incorreto. Tente de novo.')).toBeTruthy()
    expect(screen.getByRole('dialog', { name: 'Permissões de Maria Souza' })).toBeTruthy()
  })

  it('429: diz quanto esperar', async () => {
    renderPage({ [SAVE]: () => apiError(429, 'TOO_MANY_REQUESTS', 'Limite.', { 'Retry-After': '840' }) })
    const sheet = await openSheet()

    toggle(sheet, 'Cuidar do estoque')
    typeCode(sheet)
    save(sheet)

    expect(await within(sheet).findByText('Muitas tentativas. Tente de novo em 14 minutos.')).toBeTruthy()
  })

  it('404 ao salvar: fecha com o aviso de conta que não existe mais', async () => {
    renderPage({ [SAVE]: () => apiError(404, 'NOT_FOUND') })
    const sheet = await openSheet()

    toggle(sheet, 'Cuidar do estoque')
    typeCode(sheet)
    save(sheet)

    expect(await screen.findByText('Esta conta não existe mais. A lista foi atualizada.')).toBeTruthy()
    expect(screen.queryByRole('dialog', { name: 'Permissões de Maria Souza' })).toBeNull()
  })

  it('sem conexão: os interruptores funcionam, "Salvar" fica desabilitado com o motivo escrito', async () => {
    renderPage()
    const sheet = await openSheet()
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    window.dispatchEvent(new Event('offline'))

    await waitFor(() => expect(within(sheet).getByRole('button', { name: 'Salvar permissões' }).disabled).toBe(true))
    expect(within(sheet).getByText('Sem conexão. Volte a ficar online para salvar.')).toBeTruthy()
    toggle(sheet, 'Cuidar do estoque')
    expect(within(sheet).getByRole('switch', { name: 'Cuidar do estoque' }).checked).toBe(false)
  })

  it('o aviso de que só vale depois de salvar está perto do botão', async () => {
    renderPage()
    const sheet = await openSheet()

    expect(within(sheet).getByText('As mudanças só valem depois de Salvar permissões.')).toBeTruthy()
  })
})
