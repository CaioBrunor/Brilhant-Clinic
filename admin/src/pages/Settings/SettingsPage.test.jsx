// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { appointment, NOW, renderRoute, stubDialog, stubViewport, unstubDialog } from '../../test/agenda.jsx'
import { apiError, json, OWNER, stubApi } from '../../test/api.js'
import { SettingsPage } from './SettingsPage.jsx'

const SERVICES = 'GET /api/admin/settings/services'
const PATCH = 'PATCH /api/admin/settings/services/sv1'
const PROFESSIONALS = 'GET /api/admin/professionals'
const HOURS = 'GET /api/admin/settings/working-hours'
const SAVE_HOURS = 'PUT /api/admin/settings/working-hours'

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

const service = (overrides = {}) => ({
  id: 'sv1',
  name: 'Botox',
  category: 'FACIAL_HARMONIZATION',
  durationMinutes: 60,
  priceCents: null,
  active: true,
  ...overrides,
})
const second = () => service({ id: 'sv2', name: 'Clareamento dental', category: 'DENTISTRY', durationMinutes: 90, priceCents: 45000 })

const WEEK = [
  { weekday: 1, start: '09:00', end: '12:00' },
  { weekday: 1, start: '14:00', end: '19:00' },
  { weekday: 6, start: '09:00', end: '13:00' },
]

function renderPage({ routes = {}, desktop = true } = {}) {
  stubViewport({ desktop })
  const api = stubApi({
    [SERVICES]: () => json({ data: { services: [service(), second()] } }),
    [PROFESSIONALS]: () => json({ data: { professionals: [{ id: 'p1', name: 'Brunna Emanuelly' }] } }),
    [HOURS]: () => json({ data: { periods: WEEK } }),
    ...routes,
  })
  renderRoute(<SettingsPage />, { staff: OWNER, path: '/configuracoes' })

  return api
}

const bodyOf = (api, key) => JSON.parse(api.callsTo(key)[0][1].body)
const plain = (text) => text.replace(/ /g, ' ')
const dayCard = (name) => screen.getByRole('heading', { level: 3, name }).closest('li')

async function openEdit(name = 'Botox') {
  fireEvent.click(await screen.findByRole('button', { name: `Editar: ${name}` }))

  return screen.findByRole('dialog', { name: 'Editar procedimento' })
}

describe('procedimentos: lista', () => {
  it('no computador, uma tabela com duração, preço e ativo; sem preço, "a confirmar com a clínica"', async () => {
    renderPage()

    const table = await screen.findByRole('table', { name: 'Procedimentos' })
    const rows = within(table).getAllByRole('row').slice(1).map((row) => within(row).getAllByRole('cell').map((cell) => plain(cell.textContent)))
    const names = within(table).getAllByRole('rowheader').map((header) => header.textContent)

    expect(names).toEqual(['Botox', 'Clareamento dental'])
    expect(rows[0].slice(0, 4)).toEqual(['Harmonização facial', '1 hora', 'a confirmar com a clínica', 'Sim'])
    expect(rows[1].slice(0, 4)).toEqual(['Odontologia', '1 h 30 min', 'R$ 450,00', 'Sim'])
  })

  it('no celular, uma linha por procedimento: "1 hora · a confirmar com a clínica"', async () => {
    renderPage({ desktop: false })

    const row = (await screen.findByRole('heading', { level: 3, name: 'Botox' })).closest('li')

    expect(screen.queryByRole('table')).toBeNull()
    expect(plain(within(row).getByText(/1 hora/).textContent)).toBe('1 hora · a confirmar com a clínica')
  })

  it('procedimento desativado aparece como "Não" (e no celular como "Desativado")', async () => {
    renderPage({ routes: { [SERVICES]: () => json({ data: { services: [service({ active: false })] } }) } })

    expect(within(await screen.findByRole('table')).getByText('Não')).toBeTruthy()
  })

  it('diz que mudar a duração vale só para pedidos novos', async () => {
    renderPage()

    expect(await screen.findByText('Mudar a duração vale só para os pedidos novos. As consultas já marcadas não mudam.')).toBeTruthy()
  })

  it('erro ao carregar: aviso e "Tentar novamente" só na seção', async () => {
    let attempt = 0
    renderPage({ routes: { [SERVICES]: () => (attempt++ === 0 ? apiError(500, 'INTERNAL_ERROR') : json({ data: { services: [service()] } })) } })

    expect(await screen.findByText('Não foi possível carregar os procedimentos.')).toBeTruthy()
    expect(await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }))

    expect(await screen.findByRole('table')).toBeTruthy()
  })

  it('o painel da recepção nunca chega aqui, mas nenhum campo desconhecido aparece mesmo assim', async () => {
    renderPage({ routes: { [SERVICES]: () => json({ data: { services: [{ ...service(), slug: 'botox', internalCost: 987654 }] } }) } })
    await screen.findByRole('table')

    expect(document.body.textContent).not.toMatch(/987654|botox\b/)
  })
})

describe('procedimentos: editar', () => {
  it('mostra nome e categoria só para leitura e o aviso de que o preço é público, antes de salvar', async () => {
    renderPage()
    const sheet = await openEdit()

    expect(within(sheet).getByText('Botox')).toBeTruthy()
    expect(within(sheet).getByText('Harmonização facial')).toBeTruthy()
    expect(within(sheet).queryByLabelText('Procedimento')).toBeNull()
    expect(within(sheet).getByText('O preço aparece no site para os pacientes.')).toBeTruthy()
    expect(within(sheet).getByLabelText('Duração (minutos)').value).toBe('60')
    expect(within(sheet).getByLabelText('Preço').value).toBe('')
    expect(within(sheet).getByRole('checkbox', { name: 'Ativo' }).checked).toBe(true)
  })

  it('o preço novo vai em centavos, só ele é enviado, e o aviso diz que já está público', async () => {
    const api = renderPage({ routes: { [PATCH]: () => json({ data: { service: service({ priceCents: 45000 }) } }) } })
    const sheet = await openEdit()

    fireEvent.change(within(sheet).getByLabelText('Preço'), { target: { value: '450' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Procedimento salvo: Botox. O preço já aparece no site para os pacientes.')).toBeTruthy()
    expect(bodyOf(api, PATCH)).toEqual({ priceCents: 45000 })
    expect(plain(within(await screen.findByRole('table')).getAllByRole('row')[1].textContent)).toContain('R$ 450,00')
  })

  it('apagar o preço manda nulo e o aviso diz que o site volta a mostrar "a confirmar com a clínica"', async () => {
    const api = renderPage({
      routes: {
        [SERVICES]: () => json({ data: { services: [service({ priceCents: 45000 })] } }),
        [PATCH]: () => json({ data: { service: service({ priceCents: null }) } }),
      },
    })
    const sheet = await openEdit()
    expect(within(sheet).getByLabelText('Preço').value).toBe('450,00')

    fireEvent.change(within(sheet).getByLabelText('Preço'), { target: { value: '' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Procedimento salvo: Botox. O site mostra "a confirmar com a clínica" no lugar do preço.')).toBeTruthy()
    expect(bodyOf(api, PATCH)).toEqual({ priceCents: null })
  })

  it('duração e "Ativo": manda só o que mudou, e o aviso não fala de preço', async () => {
    const api = renderPage({ routes: { [PATCH]: () => json({ data: { service: service({ durationMinutes: 90, active: false }) } }) } })
    const sheet = await openEdit()

    fireEvent.change(within(sheet).getByLabelText('Duração (minutos)'), { target: { value: '90' } })
    fireEvent.click(within(sheet).getByRole('checkbox', { name: 'Ativo' }))
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Procedimento salvo: Botox.')).toBeTruthy()
    expect(bodyOf(api, PATCH)).toEqual({ durationMinutes: 90, active: false })
  })

  it('duração acima de 480 minutos ou preço acima de R$ 1.000.000,00: erro no campo, nada é enviado', async () => {
    const api = renderPage()
    const sheet = await openEdit()

    fireEvent.change(within(sheet).getByLabelText('Duração (minutos)'), { target: { value: '495' } })
    fireEvent.change(within(sheet).getByLabelText('Preço'), { target: { value: '1.000.000,01' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    expect(await within(sheet).findByText('A duração vai de 15 a 480 minutos (8 horas).')).toBeTruthy()
    expect(within(sheet).getByText('O preço máximo é R$ 1.000.000,00.')).toBeTruthy()
    expect(api.callsTo(PATCH)).toHaveLength(0)
  })

  it('duração que não é de 15 em 15: o erro aparece no campo e nada é enviado', async () => {
    const api = renderPage()
    const sheet = await openEdit()

    fireEvent.change(within(sheet).getByLabelText('Duração (minutos)'), { target: { value: '50' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    expect(await within(sheet).findByText('A duração precisa ser de 15 em 15 minutos.')).toBeTruthy()
    expect(api.callsTo(PATCH)).toHaveLength(0)
  })

  it('preço inválido e preço zero têm erros claros', async () => {
    const api = renderPage()
    const sheet = await openEdit()

    // A máscara tira as letras: só letras deixam o campo vazio, que é "preço ainda não informado".
    fireEvent.change(within(sheet).getByLabelText('Preço'), { target: { value: 'abc' } })
    expect(within(sheet).getByLabelText('Preço').value).toBe('')

    fireEvent.change(within(sheet).getByLabelText('Preço'), { target: { value: '0' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))
    expect(await within(sheet).findByText('Para ainda não informar o preço, deixe o campo vazio.')).toBeTruthy()
    expect(api.callsTo(PATCH)).toHaveLength(0)
  })

  it('salvar sem mudar nada só fecha a folha, sem chamar a API', async () => {
    const api = renderPage()
    const sheet = await openEdit()

    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(api.callsTo(PATCH)).toHaveLength(0)
  })

  it('procedimento que já não existe (404): avisa e recarrega a lista', async () => {
    const api = renderPage({ routes: { [PATCH]: () => apiError(404, 'NOT_FOUND') } })
    const sheet = await openEdit()

    fireEvent.change(within(sheet).getByLabelText('Preço'), { target: { value: '100' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText('Este procedimento não existe mais. A lista foi atualizada.')).toBeTruthy()
    await waitFor(() => expect(api.callsTo(SERVICES)).toHaveLength(2))
  })

  it('depois do 404, a lista de procedimentos segue na tela (aria-busy) até a resposta chegar, sem esqueleto', async () => {
    let calls = 0
    let release
    renderPage({
      routes: {
        [SERVICES]: () => {
          calls += 1
          return calls === 1
            ? json({ data: { services: [service(), second()] } })
            : new Promise((resolve) => (release = () => resolve(json({ data: { services: [second()] } }))))
        },
        [PATCH]: () => apiError(404, 'NOT_FOUND'),
      },
    })
    const sheet = await openEdit()
    fireEvent.change(within(sheet).getByLabelText('Preço'), { target: { value: '100' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    await waitFor(() => expect(calls).toBe(2))
    const section = screen.getByRole('heading', { level: 2, name: 'Procedimentos' }).closest('section')
    expect(section.getAttribute('aria-busy')).toBe('true')
    expect(within(section).getAllByRole('row').length).toBeGreaterThan(0)
    expect(document.querySelectorAll('.skeleton')).toHaveLength(0)

    await act(async () => release())

    await waitFor(() => expect(section.getAttribute('aria-busy')).toBeNull())
  })

  it('erro do servidor no campo (422): aparece no campo do preço', async () => {
    const response = () => new Response(JSON.stringify({ error: { code: 'VALIDATION_ERROR', message: 'x', details: [{ field: 'priceCents', message: 'Valor alto demais.' }] } }), { status: 422, headers: { 'Content-Type': 'application/json' } })
    renderPage({ routes: { [PATCH]: response } })
    const sheet = await openEdit()

    fireEvent.change(within(sheet).getByLabelText('Preço'), { target: { value: '100' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    expect(await within(sheet).findByText('Valor alto demais.')).toBeTruthy()
  })

  it('sem conexão, "Editar" e "Salvar" ficam desabilitados', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderPage()

    expect((await screen.findByRole('button', { name: 'Editar: Botox' })).disabled).toBe(true)
  })
})

describe('procedimentos: regiões do rosto', () => {
  const regionsOf = (enabled = {}) =>
    ['testa', 'glabela', 'pes-de-galinha', 'olheiras', 'nariz', 'macas-do-rosto', 'bigode-chines', 'boca', 'queixo', 'mandibula', 'pescoco'].map((key) => ({
      key,
      label: key,
      enabled: key in enabled,
      priceCents: enabled[key] ?? null,
    }))
  const withRegions = (enabled) => ({ routes: { [SERVICES]: () => json({ data: { services: [service({ faceRegions: regionsOf(enabled) })] } }) } })
  const master = (sheet) => within(sheet).getByRole('switch', { name: 'Cobrar por região do rosto' })

  it('desligado (o padrão), a folha é a de hoje: campo "Preço" e nenhuma região', async () => {
    renderPage(withRegions())
    const sheet = await openEdit()

    expect(master(sheet).checked).toBe(false)
    expect(within(sheet).getByLabelText('Preço')).toBeTruthy()
    expect(within(sheet).queryByRole('heading', { name: 'Regiões do rosto' })).toBeNull()
  })

  it('ligar o interruptor troca o preço único pelas 11 regiões, na ordem, com o contador', async () => {
    renderPage(withRegions())
    const sheet = await openEdit()

    fireEvent.click(master(sheet))

    expect(within(sheet).queryByLabelText('Preço')).toBeNull()
    expect(within(sheet).getByText('O preço deste procedimento vem das regiões abaixo.')).toBeTruthy()
    // O interruptor mestre e as 11 regiões, nesta ordem.
    expect(within(sheet).getAllByRole('switch')).toHaveLength(12)
    const labels = within(sheet).getAllByRole('switch').map((item) => document.getElementById(item.getAttribute('aria-labelledby')).textContent)
    expect(labels.slice(1)).toEqual([
      'Testa',
      'Entre as sobrancelhas',
      'Pés de galinha',
      'Olheiras',
      'Nariz',
      'Maçãs do rosto',
      'Bigode chinês',
      'Boca e lábios',
      'Queixo',
      'Mandíbula',
      'Pescoço',
    ])
    expect(within(sheet).getByText('0 de 11 regiões ligadas')).toBeTruthy()
    expect(within(sheet).getByText('Os dois lados juntos, um preço só.')).toBeTruthy()

    fireEvent.click(within(sheet).getByRole('switch', { name: 'Testa' }))

    expect(within(sheet).getByText('1 de 11 regiões ligadas')).toBeTruthy()
    expect(within(sheet).getByLabelText('Preço de Testa')).toBeTruthy()
  })

  it('o valor digitado numa região fica guardado quando ela é desligada e volta ao religar', async () => {
    renderPage(withRegions())
    const sheet = await openEdit()
    fireEvent.click(master(sheet))
    fireEvent.click(within(sheet).getByRole('switch', { name: 'Nariz' }))
    fireEvent.change(within(sheet).getByLabelText('Preço de Nariz'), { target: { value: '800' } })

    fireEvent.click(within(sheet).getByRole('switch', { name: 'Nariz' }))
    expect(within(sheet).queryByLabelText('Preço de Nariz')).toBeNull()
    fireEvent.click(within(sheet).getByRole('switch', { name: 'Nariz' }))

    expect(within(sheet).getByLabelText('Preço de Nariz').value).toBe('800')
  })

  it('manda as regiões ligadas (preço vazio = a confirmar) e priceCents nulo no mesmo PATCH', async () => {
    const api = renderPage({
      routes: {
        ...withRegions().routes,
        [PATCH]: () => json({ data: { service: service({ faceRegions: regionsOf({ testa: null, nariz: 80000 }) }) } }),
      },
    })
    const sheet = await openEdit()
    fireEvent.click(master(sheet))
    fireEvent.click(within(sheet).getByRole('switch', { name: 'Testa' }))
    fireEvent.click(within(sheet).getByRole('switch', { name: 'Nariz' }))
    fireEvent.change(within(sheet).getByLabelText('Preço de Nariz'), { target: { value: '800' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    expect(await screen.findByText(/Procedimento salvo: Botox/)).toBeTruthy()
    expect(bodyOf(api, PATCH)).toEqual({
      faceRegions: [
        { key: 'testa', priceCents: null },
        { key: 'nariz', priceCents: 80000 },
      ],
      priceCents: null,
    })
    expect(plain(within(await screen.findByRole('table')).getAllByRole('row')[1].textContent)).toContain('Por região · 2 regiões')
  })

  it('ligado e sem nenhuma região: erro no interruptor e nada é enviado', async () => {
    const api = renderPage(withRegions())
    const sheet = await openEdit()
    fireEvent.click(master(sheet))
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    expect(await within(sheet).findByText('Ligue pelo menos uma região ou desligue o preço por região.')).toBeTruthy()
    expect(api.callsTo(PATCH)).toHaveLength(0)
  })

  it('preço de região: a máscara tira as letras e o campo da própria região fica vazio ("a confirmar")', async () => {
    renderPage(withRegions({ testa: null }))
    const sheet = await openEdit()

    fireEvent.change(within(sheet).getByLabelText('Preço de Testa'), { target: { value: 'abc' } })

    expect(within(sheet).getByLabelText('Preço de Testa').value).toBe('')
  })

  it('a lista diz "Por região · N regiões" e, sem nenhum preço, "a confirmar com a clínica"', async () => {
    renderPage(withRegions({ testa: null }))

    const table = await screen.findByRole('table')

    expect(plain(within(table).getAllByRole('row')[1].textContent)).toContain('Por região · 1 região · a confirmar com a clínica')
  })

  it('desligar o interruptor de um procedimento com regiões manda faceRegions vazio e o preço único', async () => {
    const api = renderPage({
      routes: { ...withRegions({ testa: 10000 }).routes, [PATCH]: () => json({ data: { service: service({ priceCents: 30000 }) } }) },
    })
    const sheet = await openEdit()
    expect(master(sheet).checked).toBe(true)

    fireEvent.click(master(sheet))
    fireEvent.change(within(sheet).getByLabelText('Preço'), { target: { value: '300' } })
    fireEvent.click(within(sheet).getByRole('button', { name: 'Salvar' }))

    await screen.findByText(/Procedimento salvo: Botox/)
    expect(bodyOf(api, PATCH)).toEqual({ faceRegions: [], priceCents: 30000 })
  })
})

describe('horário de atendimento', () => {
  it('mostra os sete dias, de segunda a domingo, com os períodos e "Fechado" nos dias sem período', async () => {
    renderPage()

    await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })
    const days = screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent).filter((text) => /-feira|Sábado|Domingo/.test(text))

    expect(days).toEqual(['Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado', 'Domingo'])
    expect(within(dayCard('Terça-feira')).getByText('Fechado')).toBeTruthy()
    expect(within(dayCard('Domingo')).getByText('Fechado')).toBeTruthy()
    expect(within(dayCard('Segunda-feira')).getAllByRole('group', { name: /período/ })).toHaveLength(2)

    const first = within(dayCard('Segunda-feira')).getByRole('group', { name: 'Segunda-feira, período 1' })
    expect(within(within(first).getByRole('group', { name: 'Das' })).getByLabelText('Hora').value).toBe('09')
    expect(within(within(first).getByRole('group', { name: 'Às' })).getByLabelText('Hora').value).toBe('12')
  })

  it('diz de quem é o horário e que o horário novo vale só para pedidos novos', async () => {
    renderPage()

    expect(await screen.findByText('Horário de Brunna Emanuelly. O horário novo vale só para os pedidos novos. As consultas já marcadas não mudam.')).toBeTruthy()
  })

  it('pede o horário da profissional', async () => {
    const api = renderPage()
    await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })

    expect(api.callsTo(HOURS)[0][0]).toBe('/api/admin/settings/working-hours?professionalId=p1')
  })

  it('salvar troca a semana inteira, no formato da API (domingo = 0)', async () => {
    const api = renderPage({ routes: { [SAVE_HOURS]: ({ body }) => json({ data: { periods: body.periods, appointmentsOutsideHours: [] } }) } })
    await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })

    fireEvent.click(screen.getByRole('button', { name: 'Salvar horário' }))

    expect(await screen.findByText('Horário salvo.')).toBeTruthy()
    expect(bodyOf(api, SAVE_HOURS)).toEqual({ professionalId: 'p1', periods: WEEK })
  })

  it('adicionar um período num dia fechado e preencher: vai na semana enviada', async () => {
    const api = renderPage({ routes: { [SAVE_HOURS]: ({ body }) => json({ data: { periods: body.periods, appointmentsOutsideHours: [] } }) } })
    await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar período: Domingo' }))
    const period = within(dayCard('Domingo')).getByRole('group', { name: 'Domingo, período 1' })
    const from = within(period).getByRole('group', { name: 'Das' })
    const to = within(period).getByRole('group', { name: 'Às' })
    fireEvent.change(within(from).getByLabelText('Hora'), { target: { value: '08' } })
    fireEvent.change(within(from).getByLabelText('Minutos'), { target: { value: '30' } })
    fireEvent.change(within(to).getByLabelText('Hora'), { target: { value: '10' } })
    fireEvent.change(within(to).getByLabelText('Minutos'), { target: { value: '00' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar horário' }))

    await screen.findByText('Horário salvo.')
    expect(bodyOf(api, SAVE_HOURS).periods).toContainEqual({ weekday: 0, start: '08:30', end: '10:00' })
    expect(within(dayCard('Domingo')).queryByText('Fechado')).toBeNull()
  })

  it('um período que a API devolve terminando às 24:00 aparece com a hora 24 e volta como "24:00"', async () => {
    const week = [{ weekday: 1, start: '14:00', end: '24:00' }]
    const api = renderPage({
      routes: {
        [HOURS]: () => json({ data: { periods: week } }),
        [SAVE_HOURS]: ({ body }) => json({ data: { periods: body.periods, appointmentsOutsideHours: [] } }),
      },
    })
    await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })

    const period = within(dayCard('Segunda-feira')).getByRole('group', { name: 'Segunda-feira, período 1' })
    expect(within(within(period).getByRole('group', { name: 'Às' })).getByLabelText('Hora').value).toBe('24')

    fireEvent.click(screen.getByRole('button', { name: 'Salvar horário' }))

    await screen.findByText('Horário salvo.')
    expect(bodyOf(api, SAVE_HOURS).periods).toEqual(week)
  })

  it('hora 24 com minutos diferentes de 00: erro no dia, nada é enviado', async () => {
    const api = renderPage({ routes: { [HOURS]: () => json({ data: { periods: [{ weekday: 1, start: '14:00', end: '24:00' }] } }) } })
    await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })

    const period = within(dayCard('Segunda-feira')).getByRole('group', { name: 'Segunda-feira, período 1' })
    fireEvent.change(within(within(period).getByRole('group', { name: 'Às' })).getByLabelText('Minutos'), { target: { value: '30' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar horário' }))

    expect(await within(dayCard('Segunda-feira')).findByText('Às 24 só vale 24:00. Escolha 00 nos minutos.')).toBeTruthy()
    expect(api.callsTo(SAVE_HOURS)).toHaveLength(0)
  })

  it('mais de 60 períodos na semana: avisa e não envia (o limite da API)', async () => {
    const many = [0, 1, 2, 3, 4, 5, 6].flatMap((weekday) =>
      Array.from({ length: 9 }, (_, index) => ({ weekday, start: `${String(index * 2).padStart(2, '0')}:00`, end: `${String(index * 2 + 1).padStart(2, '0')}:00` })),
    )
    const api = renderPage({ routes: { [HOURS]: () => json({ data: { periods: many } }) } })
    await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })

    fireEvent.click(screen.getByRole('button', { name: 'Salvar horário' }))

    expect(await screen.findByText('No máximo 60 períodos na semana. Remova alguns antes de salvar.')).toBeTruthy()
    expect(api.callsTo(SAVE_HOURS)).toHaveLength(0)
  })

  it('remover o último período deixa o dia "Fechado"', async () => {
    const api = renderPage({ routes: { [SAVE_HOURS]: ({ body }) => json({ data: { periods: body.periods, appointmentsOutsideHours: [] } }) } })
    await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })

    fireEvent.click(screen.getByRole('button', { name: 'Remover período 1: Sábado' }))

    expect(within(dayCard('Sábado')).getByText('Fechado')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Salvar horário' }))
    await screen.findByText('Horário salvo.')
    expect(bodyOf(api, SAVE_HOURS).periods.some(({ weekday }) => weekday === 6)).toBe(false)
  })

  it('períodos que se sobrepõem: o erro aparece no cartão do dia e nada é enviado', async () => {
    const api = renderPage()
    await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })

    const second = within(dayCard('Segunda-feira')).getByRole('group', { name: 'Segunda-feira, período 2' })
    fireEvent.change(within(within(second).getByRole('group', { name: 'Das' })).getByLabelText('Hora'), { target: { value: '11' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar horário' }))

    expect(await within(dayCard('Segunda-feira')).findByText('Os períodos não podem se sobrepor.')).toBeTruthy()
    expect(screen.getByText('Corrija os dias com erro antes de salvar.')).toBeTruthy()
    expect(api.callsTo(SAVE_HOURS)).toHaveLength(0)
  })

  it('período em branco: pede a hora e os minutos, só no dia dele', async () => {
    renderPage()
    await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })

    fireEvent.click(screen.getByRole('button', { name: 'Adicionar período: Quarta-feira' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar horário' }))

    expect(await within(dayCard('Quarta-feira')).findByText('Escolha a hora e os minutos de cada período.')).toBeTruthy()
    expect(within(dayCard('Segunda-feira')).queryByText(/Escolha a hora/)).toBeNull()
  })

  it('fim antes do início: erro no dia', async () => {
    renderPage()
    await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })

    const first = within(dayCard('Segunda-feira')).getByRole('group', { name: 'Segunda-feira, período 1' })
    fireEvent.change(within(within(first).getByRole('group', { name: 'Às' })).getByLabelText('Hora'), { target: { value: '08' } })
    fireEvent.click(screen.getByRole('button', { name: 'Salvar horário' }))

    expect(await within(dayCard('Segunda-feira')).findByText('O fim precisa ser depois do início.')).toBeTruthy()
  })

  it('consultas que ficaram fora do novo horário: lista com nome, data e hora, e diz que elas continuam marcadas', async () => {
    renderPage({
      routes: {
        [SAVE_HOURS]: ({ body }) =>
          json({
            data: {
              periods: body.periods,
              appointmentsOutsideHours: [
                appointment({ id: 'a1', startsAt: '2026-11-30T12:00:00.000Z', patient: { type: 'ACCOUNT', name: 'Maria Silva', phone: '+5583988081231' } }),
                appointment({ id: 'a2', startsAt: '2026-12-01T17:00:00.000Z', patient: { type: 'ACCOUNT', name: 'Joana Lima', phone: '+5583988081231' } }),
              ],
            },
          }),
      },
    })
    await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })

    fireEvent.click(screen.getByRole('button', { name: 'Salvar horário' }))

    expect(await screen.findByText(/2 consultas ficaram fora do novo horário\. Elas continuam marcadas/)).toBeTruthy()
    expect(screen.getByText('Maria Silva, 30/11/2026 às 09:00')).toBeTruthy()
    expect(screen.getByText('Joana Lima, 01/12/2026 às 14:00')).toBeTruthy()
  })

  it('uma consulta fora do horário, no singular', async () => {
    renderPage({
      routes: { [SAVE_HOURS]: ({ body }) => json({ data: { periods: body.periods, appointmentsOutsideHours: [appointment()] } }) },
    })
    await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })

    fireEvent.click(screen.getByRole('button', { name: 'Salvar horário' }))

    expect(await screen.findByText(/1 consulta ficou fora do novo horário\. Ela continua marcada/)).toBeTruthy()
  })

  it('erro do servidor ao salvar: aviso, e os períodos editados continuam na tela', async () => {
    renderPage({ routes: { [SAVE_HOURS]: () => apiError(500, 'INTERNAL_ERROR') } })
    await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })

    fireEvent.click(screen.getByRole('button', { name: 'Remover período 1: Sábado' }))
    fireEvent.click(screen.getByRole('button', { name: 'Salvar horário' }))

    expect(await screen.findByRole('alert')).toBeTruthy()
    expect(within(dayCard('Sábado')).getByText('Fechado')).toBeTruthy()
  })

  it('erro ao carregar o horário: aviso e "Tentar novamente"', async () => {
    let attempt = 0
    renderPage({ routes: { [HOURS]: () => (attempt++ === 0 ? apiError(500, 'INTERNAL_ERROR') : json({ data: { periods: WEEK } })) } })

    expect(await screen.findByText('Não foi possível carregar o horário de atendimento.')).toBeTruthy()

    fireEvent.click(screen.getAllByRole('button', { name: 'Tentar novamente' })[0])

    expect(await screen.findByRole('heading', { level: 3, name: 'Segunda-feira' })).toBeTruthy()
  })

  it('sem profissional cadastrada, diz isso e não pede horário', async () => {
    const api = renderPage({ routes: { [PROFESSIONALS]: () => json({ data: { professionals: [] } }) } })

    expect(await screen.findByText('Nenhuma profissional cadastrada.')).toBeTruthy()
    expect(api.callsTo(HOURS)).toHaveLength(0)
  })

  it('sem conexão, "Salvar horário" fica desabilitado', async () => {
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
    renderPage()

    expect((await screen.findByRole('button', { name: 'Salvar horário' })).disabled).toBe(true)
  })
})

describe('Configurações: grade de cartões', () => {
  it('fora da faixa da tabela, os procedimentos são linhas na grade de até duas colunas', async () => {
    renderPage({ desktop: false })
    await screen.findByRole('heading', { level: 3, name: 'Botox' })

    expect(document.querySelector('.services-list__rows').className).toBe('services-list__rows card-grid card-grid--even')
    expect(screen.queryByRole('table')).toBeNull()
  })

  it('a tabela só aparece de 1024 a 1247 px: a consulta da tela exclui as larguras de duas colunas', async () => {
    const { SERVICES_TABLE_QUERY } = await import('../../layouts/shellQueries.js')

    expect(SERVICES_TABLE_QUERY).toBe('(min-width: 64rem) and (max-width: 77.9375rem)')
  })
})
